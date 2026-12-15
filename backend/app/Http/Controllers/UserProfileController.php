<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class UserProfileController extends Controller
{
    public function show(User $user): JsonResponse
    {
        return response()->json([
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'bio' => $user->bio,
                'avatar' => $user->avatar_path
                    ? Storage::disk(config('filesystems.default'))->url($user->avatar_path)
                    : null,
                'joined_at' => $user->created_at,
            ],
        ]);
    }

    public function update(Request $request): JsonResponse
    {
        $user = $request->user();

        $data = $request->validate([
            'name' => ['nullable', 'string', 'max:120'],
            'bio' => ['nullable', 'string', 'max:500'],
            'avatar' => ['nullable', 'image', 'max:5120'],
        ]);

        $disk = config('filesystems.default');
        $oldAvatar = $user->avatar_path;

        if (!empty($data['name'])) {
            $user->name = $data['name'];
        }

        if (array_key_exists('bio', $data)) {
            $user->bio = $data['bio'];
        }

        if ($request->hasFile('avatar')) {
            $user->avatar_path = $request->file('avatar')->store('avatars', $disk);
        }

        $user->save();

        if ($request->hasFile('avatar') && $oldAvatar) {
            Storage::disk($disk)->delete($oldAvatar);
        }

        return response()->json([
            'message' => 'Profile updated successfully.',
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'bio' => $user->bio,
                'avatar' => $user->avatar_path
                    ? Storage::disk($disk)->url($user->avatar_path)
                    : null,
            ],
        ]);
    }
}
