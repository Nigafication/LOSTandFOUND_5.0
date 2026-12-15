<?php

namespace Tests\Feature;

use App\Models\Conversation;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PrivateMessagingTest extends TestCase
{
    use RefreshDatabase;

    private function makeUser(string $name): User
    {
        return User::create([
            'name' => $name,
            'email' => strtolower(str_replace(' ', '.', $name)).'@example.com',
            'password' => 'password',
        ]);
    }

    public function test_users_can_start_and_reuse_the_same_conversation(): void
    {
        $first = $this->makeUser('First User');
        $second = $this->makeUser('Second User');

        $this->actingAs($first)
            ->postJson("/api/users/{$second->id}/conversations")
            ->assertOk()
            ->assertJsonPath('conversation.user.id', $second->id);

        $this->actingAs($second)
            ->postJson("/api/users/{$first->id}/conversations")
            ->assertOk()
            ->assertJsonPath('conversation.user.id', $first->id);

        $this->assertDatabaseCount('conversations', 1);
    }

    public function test_users_can_send_and_retrieve_private_messages(): void
    {
        $first = $this->makeUser('First User');
        $second = $this->makeUser('Second User');

        $conversation = Conversation::create([
            'user_one_id' => min($first->id, $second->id),
            'user_two_id' => max($first->id, $second->id),
        ]);

        $this->actingAs($first)
            ->postJson("/api/conversations/{$conversation->id}/messages", [
                'body' => 'Hello, this is a private message.',
            ])
            ->assertCreated()
            ->assertJsonPath('message.body', 'Hello, this is a private message.')
            ->assertJsonPath('message.sender_id', $first->id);

        $this->actingAs($second)
            ->getJson("/api/conversations/{$conversation->id}/messages")
            ->assertOk()
            ->assertJsonPath('data.0.body', 'Hello, this is a private message.')
            ->assertJsonPath('data.0.sender_id', $first->id);

        $this->assertDatabaseMissing('messages', [
            'conversation_id' => $conversation->id,
            'sender_id' => $first->id,
            'read_at' => null,
        ]);
    }

    public function test_non_participant_cannot_read_a_conversation(): void
    {
        $first = $this->makeUser('First User');
        $second = $this->makeUser('Second User');
        $outsider = $this->makeUser('Outsider');

        $conversation = Conversation::create([
            'user_one_id' => min($first->id, $second->id),
            'user_two_id' => max($first->id, $second->id),
        ]);

        $this->actingAs($outsider)
            ->getJson("/api/conversations/{$conversation->id}/messages")
            ->assertNotFound();
    }

    public function test_non_participant_cannot_send_a_message(): void
    {
        $first = $this->makeUser('First User');
        $second = $this->makeUser('Second User');
        $outsider = $this->makeUser('Outsider');

        $conversation = Conversation::create([
            'user_one_id' => min($first->id, $second->id),
            'user_two_id' => max($first->id, $second->id),
        ]);

        $this->actingAs($outsider)
            ->postJson("/api/conversations/{$conversation->id}/messages", [
                'body' => 'This should not be sent.',
            ])
            ->assertNotFound();

        $this->assertDatabaseCount('messages', 0);
    }

    public function test_users_cannot_start_a_conversation_with_themselves(): void
    {
        $user = $this->makeUser('Same User');

        $this->actingAs($user)
            ->postJson("/api/users/{$user->id}/conversations")
            ->assertUnprocessable();

        $this->assertDatabaseCount('conversations', 0);
    }

    public function test_guest_cannot_access_private_messaging_routes(): void
    {
        $user = $this->makeUser('Other User');

        $this->getJson('/api/conversations')
            ->assertUnauthorized();

        $this->postJson("/api/users/{$user->id}/conversations")
            ->assertUnauthorized();
    }
}
