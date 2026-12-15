<?php

namespace App\Http\Controllers;

use App\Models\ItemComment;
use App\Models\LostFoundItem;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

class ItemCommentController extends Controller
{
    private function formatComment(ItemComment $comment): array
    {
        return [
            'id' => $comment->id,
            'body' => $comment->body,
            'created_at' => $comment->created_at,
            'parent_comment_id' => $comment->parent_comment_id,
            'user' => [
                'id' => $comment->user->id,
                'name' => $comment->user->name,
                'bio' => $comment->user->bio,
                'avatar' => $comment->user->avatar_path
                    ? Storage::disk(config('filesystems.default'))->url($comment->user->avatar_path)
                    : null,
            ],
            'replies' => $comment->relationLoaded('replies')
                ? $comment->replies->map(fn (ItemComment $reply) => $this->formatComment($reply))->values()
                : [],
        ];
    }

    public function index(LostFoundItem $item): JsonResponse
    {
        $comments = $item->comments()
            ->whereNull('parent_comment_id')
            ->with([
                'user:id,name,bio,avatar_path',
                'replies.user:id,name,bio,avatar_path',
            ])
            ->oldest()
            ->get()
            ->map(fn (ItemComment $comment) => $this->formatComment($comment));

        return response()->json([
            'data' => $comments,
            'comments_locked' => $item->status !== 'open',
        ]);
    }

    public function store(Request $request, LostFoundItem $item): JsonResponse
    {
        $data = $request->validate([
            'body' => ['required', 'string', 'min:1', 'max:2000'],
            'parent_comment_id' => ['nullable', 'integer', 'exists:item_comments,id'],
        ]);

        $comment = DB::transaction(function () use ($request, $item, $data) {
            $lockedItem = LostFoundItem::query()
                ->lockForUpdate()
                ->findOrFail($item->id);

            if ($lockedItem->status !== 'open') {
                return null;
            }

            $parentId = $data['parent_comment_id'] ?? null;

            if ($parentId !== null) {
                $parent = ItemComment::query()
                    ->where('id', $parentId)
                    ->where('lost_found_item_id', $lockedItem->id)
                    ->whereNull('parent_comment_id')
                    ->first();

                if (! $parent) {
                    throw ValidationException::withMessages([
                        'parent_comment_id' => 'You can only reply to an existing comment on this item.',
                    ]);
                }
            }

            return $lockedItem->comments()->create([
                'user_id' => $request->user()->id,
                'parent_comment_id' => $parentId,
                'body' => trim($data['body']),
            ]);
        });

        if (! $comment) {
            return response()->json([
                'message' => 'Comments are locked because this item has been resolved.',
            ], 409);
        }

        $comment->load('user:id,name,bio,avatar_path');

        return response()->json([
            'comment' => $this->formatComment($comment),
        ], 201);
    }
}
