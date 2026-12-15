<?php

namespace App\Http\Controllers;

use App\Models\Conversation;
use App\Models\Message;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PrivateMessageController extends Controller
{
    private function isParticipant(Conversation $conversation, int $userId): bool
    {
        return $conversation->user_one_id === $userId
            || $conversation->user_two_id === $userId;
    }

    private function otherUser(Conversation $conversation, int $userId): User
    {
        return $conversation->user_one_id === $userId
            ? $conversation->userTwo
            : $conversation->userOne;
    }

    private function formatConversation(Conversation $conversation, int $userId): array
    {
        $other = $this->otherUser($conversation, $userId);
        $latest = $conversation->messages->first();

        return [
            'id' => $conversation->id,
            'user' => [
                'id' => $other->id,
                'name' => $other->name,
                'avatar' => $other->avatar_path
                    ? \Illuminate\Support\Facades\Storage::disk(config('filesystems.default'))->url($other->avatar_path)
                    : null,
            ],
            'last_message' => $latest ? [
                'body' => $latest->body,
                'created_at' => $latest->created_at,
                'sender_id' => $latest->sender_id,
            ] : null,
            'unread_count' => $conversation->messages
                ->where('sender_id', '!=', $userId)
                ->whereNull('read_at')
                ->count(),
        ];
    }

    private function formatMessage(Message $message): array
    {
        return [
            'id' => $message->id,
            'body' => $message->body,
            'sender_id' => $message->sender_id,
            'read_at' => $message->read_at,
            'created_at' => $message->created_at,
        ];
    }

    public function index(Request $request): JsonResponse
    {
        $userId = $request->user()->id;

        $conversations = Conversation::query()
            ->where('user_one_id', $userId)
            ->orWhere('user_two_id', $userId)
            ->with([
                'userOne:id,name,avatar_path',
                'userTwo:id,name,avatar_path',
                'messages' => fn ($query) => $query->latest()->limit(1),
            ])
            ->orderByDesc('last_message_at')
            ->orderByDesc('updated_at')
            ->get()
            ->map(fn (Conversation $conversation) => $this->formatConversation($conversation, $userId));

        return response()->json(['data' => $conversations]);
    }

    public function start(Request $request, User $user): JsonResponse
    {
        $currentUser = $request->user();

        if ($currentUser->id === $user->id) {
            return response()->json(['message' => 'You cannot message yourself.'], 422);
        }

        [$firstId, $secondId] = [
            min($currentUser->id, $user->id),
            max($currentUser->id, $user->id),
        ];

        $conversation = Conversation::firstOrCreate([
            'user_one_id' => $firstId,
            'user_two_id' => $secondId,
        ]);

        $conversation->load([
            'userOne:id,name,avatar_path',
            'userTwo:id,name,avatar_path',
            'messages' => fn ($query) => $query->latest()->limit(1),
        ]);

        return response()->json([
            'conversation' => $this->formatConversation($conversation, $currentUser->id),
        ], 200);
    }

    public function messages(Request $request, Conversation $conversation): JsonResponse
    {
        $userId = $request->user()->id;

        if (! $this->isParticipant($conversation, $userId)) {
            return response()->json(['message' => 'Conversation not found.'], 404);
        }

        $conversation->messages()
            ->where('sender_id', '!=', $userId)
            ->whereNull('read_at')
            ->update(['read_at' => now()]);

        $messages = $conversation->messages()
            ->with('sender:id,name,avatar_path')
            ->oldest()
            ->get()
            ->map(fn (Message $message) => $this->formatMessage($message));

        return response()->json(['data' => $messages]);
    }

    public function send(Request $request, Conversation $conversation): JsonResponse
    {
        $userId = $request->user()->id;

        if (! $this->isParticipant($conversation, $userId)) {
            return response()->json(['message' => 'Conversation not found.'], 404);
        }

        $data = $request->validate([
            'body' => ['required', 'string', 'min:1', 'max:5000'],
        ]);

        $message = DB::transaction(function () use ($conversation, $userId, $data) {
            $message = $conversation->messages()->create([
                'sender_id' => $userId,
                'body' => trim($data['body']),
            ]);

            $conversation->update(['last_message_at' => $message->created_at]);

            return $message;
        });

        return response()->json([
            'message' => $this->formatMessage($message),
        ], 201);
    }
}
