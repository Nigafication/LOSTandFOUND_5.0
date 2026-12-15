<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ProfileUpdateTest extends TestCase
{
    use RefreshDatabase;

    private function makeUser(): User
    {
        return User::create([
            'name' => 'Original Name',
            'email' => 'profile@example.com',
            'password' => 'password',
            'bio' => 'Original bio',
            'avatar_path' => null,
        ]);
    }

    public function test_blank_name_preserves_existing_name(): void
    {
        $user = $this->makeUser();

        $this->actingAs($user)
            ->withHeader('Accept', 'application/json')
            ->post('/api/profile', [
                '_method' => 'PATCH',
                'name' => '',
                'bio' => 'Updated bio',
            ])
            ->assertOk()
            ->assertJsonPath('user.name', 'Original Name')
            ->assertJsonPath('user.bio', 'Updated bio');

        $this->assertDatabaseHas('users', [
            'id' => $user->id,
            'name' => 'Original Name',
            'bio' => 'Updated bio',
        ]);
    }

    public function test_bio_can_be_cleared(): void
    {
        $user = $this->makeUser();

        $this->actingAs($user)
            ->withHeader('Accept', 'application/json')
            ->post('/api/profile', [
                '_method' => 'PATCH',
                'name' => 'Original Name',
                'bio' => '',
            ])
            ->assertOk()
            ->assertJsonPath('user.bio', null);

        $this->assertDatabaseHas('users', [
            'id' => $user->id,
            'bio' => null,
        ]);
    }

    public function test_omitting_avatar_preserves_existing_photo(): void
    {
        $user = $this->makeUser();
        $disk = config('filesystems.default');

        Storage::fake($disk);
        Storage::disk($disk)->put('avatars/existing.jpg', 'existing photo');
        $user->update(['avatar_path' => 'avatars/existing.jpg']);

        $this->actingAs($user)
            ->withHeader('Accept', 'application/json')
            ->post('/api/profile', [
                '_method' => 'PATCH',
                'name' => '',
                'bio' => 'Updated bio',
            ])
            ->assertOk();

        $this->assertDatabaseHas('users', [
            'id' => $user->id,
            'avatar_path' => 'avatars/existing.jpg',
        ]);

        Storage::disk($disk)->assertExists('avatars/existing.jpg');
    }

    public function test_user_can_upload_a_profile_photo(): void
    {
        $user = $this->makeUser();
        $disk = config('filesystems.default');

        Storage::fake($disk);

        $this->actingAs($user)
            ->withHeader('Accept', 'application/json')
            ->post('/api/profile', [
                '_method' => 'PATCH',
                'name' => '',
                'bio' => 'My profile',
                'avatar' => UploadedFile::fake()->createWithContent('avatar.png', base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aG7sAAAAASUVORK5CYII=')),
            ])
            ->assertOk()
            ->assertJsonPath('user.name', 'Original Name')
            ->assertJsonPath('user.bio', 'My profile');

        $user->refresh();

        $this->assertNotNull($user->avatar_path);
        Storage::disk($disk)->assertExists($user->avatar_path);
    }
}
