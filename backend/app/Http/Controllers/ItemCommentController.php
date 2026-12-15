<?php

namespace App\Http\Controllers;

use App\Models\ItemComment;
use App\Models\LostFoundItem;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class ItemCommentController extends Controller
{
    public function index(LostFoundItem $item): JsonResponse
    {
        $comments = $item->comments()
            ->with('user:id,name,bio,avatar_path')
            ->oldest()
            ->get()
            ->map(fn (ItemComment $comment) => [
                'id' => $comment->id,
                'body' => $comment->body,
                'created_at' => $comment->created_at,
                'user' => [
                    'id' => $comment->user->id,
                    'name' => $comment->user->name,
                    'bio' => $comment->user->bio,
                    'avatar' => $comment->user->avatar_path
                        ? Storage::disk(config('filesystems.default'))->url($comment->user->avatar_path)
                        : null,
                ],
            ]);

        return response()->json([
            'data' => $comments,
            'comments_locked' => $item->status !== 'open',
        ]);
    }

    public function store(Request $request, LostFoundItem $item): JsonResponse
    {
        $data = $request->validate([
            'body' => ['required', 'string', 'min:1', 'max:2000'],
        ]);

        $comment = DB::transaction(function () use ($request, $item, $data) {
            $lockedItem = LostFoundItem::query()
                ->lockForUpdate()
                ->findOrFail($item->id);

            if ($lockedItem->status !== 'open') {
                return null;
            }

            return $lockedItem->comments()->create([
                'user_id' => $request->user()->id,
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
            'comment' => [
                'id' => $comment->id,
                'body' => $comment->body,
                'created_at' => $comment->created_at,
                'user' => [
                    'id' => $comment->user->id,
                    'name' => $comment->user->name,
                    'bio' => $comment->user->bio,
                    'avatar' => $comment->user->avatar_path
                        ? Storage::disk(config('filesystems.default'))->url($comment->user->avatar_path)
                        : null,
                ],
            ],
        ], 201);
    }
}
