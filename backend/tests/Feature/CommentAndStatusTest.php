<?php

namespace Tests\Feature;

use App\Models\ItemComment;
use App\Models\LostFoundItem;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CommentAndStatusTest extends TestCase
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

    private function makeItem(User $owner, string $kind = 'found', string $status = 'open'): LostFoundItem
    {
        return LostFoundItem::create([
            'reported_by' => $owner->id,
            'title' => 'Test item',
            'kind' => $kind,
            'category' => 'Electronics',
            'description' => 'A test item description',
            'location' => 'Library',
            'status' => $status,
        ]);
    }

    public function test_authenticated_user_can_post_a_root_comment(): void
    {
        $owner = $this->makeUser('Owner');
        $visitor = $this->makeUser('Visitor');
        $item = $this->makeItem($owner);

        $this->actingAs($visitor)
            ->postJson("/api/items/{$item->id}/comments", [
                'body' => 'I have information about this item.',
            ])
            ->assertCreated()
            ->assertJsonPath('comment.body', 'I have information about this item.')
            ->assertJsonPath('comment.parent_comment_id', null);

        $this->assertDatabaseHas('item_comments', [
            'lost_found_item_id' => $item->id,
            'user_id' => $visitor->id,
            'parent_comment_id' => null,
        ]);
    }

    public function test_authenticated_user_can_reply_to_a_root_comment(): void
    {
        $owner = $this->makeUser('Owner');
        $firstUser = $this->makeUser('First User');
        $replyUser = $this->makeUser('Reply User');
        $item = $this->makeItem($owner);

        $parent = ItemComment::create([
            'lost_found_item_id' => $item->id,
            'user_id' => $firstUser->id,
            'body' => 'Is this item still available?',
        ]);

        $this->actingAs($replyUser)
            ->postJson("/api/items/{$item->id}/comments", [
                'body' => 'Yes, it is.',
                'parent_comment_id' => $parent->id,
            ])
            ->assertCreated()
            ->assertJsonPath('comment.body', 'Yes, it is.')
            ->assertJsonPath('comment.parent_comment_id', $parent->id);

        $this->assertDatabaseHas('item_comments', [
            'lost_found_item_id' => $item->id,
            'parent_comment_id' => $parent->id,
            'body' => 'Yes, it is.',
        ]);

        $this->getJson("/api/items/{$item->id}/comments")
            ->assertOk()
            ->assertJsonPath('data.0.replies.0.body', 'Yes, it is.');
    }

    public function test_reply_to_another_items_comment_is_rejected(): void
    {
        $owner = $this->makeUser('Owner');
        $visitor = $this->makeUser('Visitor');
        $firstItem = $this->makeItem($owner);
        $secondItem = $this->makeItem($owner);

        $parent = ItemComment::create([
            'lost_found_item_id' => $firstItem->id,
            'user_id' => $owner->id,
            'body' => 'Original comment',
        ]);

        $this->actingAs($visitor)
            ->postJson("/api/items/{$secondItem->id}/comments", [
                'body' => 'Invalid reply',
                'parent_comment_id' => $parent->id,
            ])
            ->assertUnprocessable();
    }

    public function test_reply_to_another_reply_is_rejected(): void
    {
        $owner = $this->makeUser('Owner');
        $visitor = $this->makeUser('Visitor');
        $item = $this->makeItem($owner);

        $parent = ItemComment::create([
            'lost_found_item_id' => $item->id,
            'user_id' => $owner->id,
            'body' => 'Root comment',
        ]);

        $reply = ItemComment::create([
            'lost_found_item_id' => $item->id,
            'user_id' => $visitor->id,
            'parent_comment_id' => $parent->id,
            'body' => 'First reply',
        ]);

        $this->actingAs($visitor)
            ->postJson("/api/items/{$item->id}/comments", [
                'body' => 'Nested reply',
                'parent_comment_id' => $reply->id,
            ])
            ->assertUnprocessable();
    }

    public function test_resolved_item_rejects_new_comments_and_replies(): void
    {
        $owner = $this->makeUser('Owner');
        $visitor = $this->makeUser('Visitor');
        $item = $this->makeItem($owner, 'found', 'closed');

        $parent = ItemComment::create([
            'lost_found_item_id' => $item->id,
            'user_id' => $owner->id,
            'body' => 'Existing comment',
        ]);

        $this->actingAs($visitor)
            ->postJson("/api/items/{$item->id}/comments", [
                'body' => 'New root comment',
            ])
            ->assertStatus(409);

        $this->actingAs($visitor)
            ->postJson("/api/items/{$item->id}/comments", [
                'body' => 'New reply',
                'parent_comment_id' => $parent->id,
            ])
            ->assertStatus(409);

        $this->getJson("/api/items/{$item->id}/comments")
            ->assertOk()
            ->assertJsonPath('comments_locked', true);
    }

    public function test_only_item_owner_can_update_status(): void
    {
        $owner = $this->makeUser('Owner');
        $visitor = $this->makeUser('Visitor');
        $item = $this->makeItem($owner, 'lost');

        $this->actingAs($visitor)
            ->patchJson("/api/items/{$item->id}/status")
            ->assertForbidden();

        $this->assertDatabaseHas('lost_found_items', [
            'id' => $item->id,
            'status' => 'open',
        ]);

        $this->actingAs($owner)
            ->patchJson("/api/items/{$item->id}/status")
            ->assertOk()
            ->assertJsonPath('status', 'Founded');

        $this->assertDatabaseHas('lost_found_items', [
            'id' => $item->id,
            'status' => 'claimed',
        ]);
    }

    public function test_owner_can_mark_found_item_as_returned_only_once(): void
    {
        $owner = $this->makeUser('Owner');
        $item = $this->makeItem($owner, 'found');

        $this->actingAs($owner)
            ->patchJson("/api/items/{$item->id}/status")
            ->assertOk()
            ->assertJsonPath('status', 'Returned');

        $this->actingAs($owner)
            ->patchJson("/api/items/{$item->id}/status")
            ->assertStatus(409);
    }

    public function test_only_item_owner_can_delete_their_item(): void
    {
        $owner = $this->makeUser('Owner');
        $visitor = $this->makeUser('Visitor');
        $item = $this->makeItem($owner);

        $this->actingAs($visitor)
            ->deleteJson("/api/items/{$item->id}")
            ->assertForbidden();

        $this->assertDatabaseHas('lost_found_items', ['id' => $item->id]);

        $this->actingAs($owner)
            ->deleteJson("/api/items/{$item->id}")
            ->assertOk()
            ->assertJsonPath('message', 'Item deleted successfully.');

        $this->assertDatabaseMissing('lost_found_items', ['id' => $item->id]);
    }

    public function test_deleted_item_also_removes_its_comments(): void
    {
        $owner = $this->makeUser('Owner');
        $visitor = $this->makeUser('Visitor');
        $item = $this->makeItem($owner);

        $comment = ItemComment::create([
            'lost_found_item_id' => $item->id,
            'user_id' => $visitor->id,
            'body' => 'Test comment',
        ]);

        $this->actingAs($owner)
            ->deleteJson("/api/items/{$item->id}")
            ->assertOk();

        $this->assertDatabaseMissing('lost_found_items', ['id' => $item->id]);
        $this->assertDatabaseMissing('item_comments', ['id' => $comment->id]);
    }


    public function test_item_owner_sees_the_unresolved_status(): void
    {
        $owner = $this->makeUser('Owner');
        $item = $this->makeItem($owner, 'found');

        $this->actingAs($owner, 'sanctum')
            ->getJson('/api/items')
            ->assertOk()
            ->assertJsonPath('data.0.status', 'Found');
    }

    public function test_other_accounts_see_pending_for_unresolved_items(): void
    {
        $owner = $this->makeUser('Owner');
        $visitor = $this->makeUser('Visitor');
        $item = $this->makeItem($owner, 'found');

        $this->actingAs($visitor, 'sanctum')
            ->getJson('/api/items')
            ->assertOk()
            ->assertJsonPath('data.0.status', 'Pending');
    }


    public function test_anonymous_item_posts_hide_the_reporters_identity(): void
    {
        $owner = $this->makeUser('Anonymous Owner');
        $visitor = $this->makeUser('Visitor');

        $this->actingAs($owner)
            ->postJson('/api/items', [
                'title' => 'Anonymous test item',
                'kind' => 'found',
                'category' => 'Electronics',
                'description' => 'A description for the anonymous item.',
                'location' => 'Library',
                'is_anonymous' => true,
            ])
            ->assertCreated()
            ->assertJsonPath('item.is_anonymous', true);

        $this->assertDatabaseHas('lost_found_items', [
            'title' => 'Anonymous test item',
            'reported_by' => $owner->id,
            'is_anonymous' => true,
        ]);

        $this->actingAs($owner, 'sanctum')
            ->getJson('/api/items')
            ->assertOk()
            ->assertJsonPath('data.0.is_anonymous', true)
            ->assertJsonPath('data.0.reporter.id', $owner->id)
            ->assertJsonPath('data.0.reporter.name', 'Anonymous Owner')
            ->assertJsonPath('data.0.can_delete', true)
            ->assertJsonPath('data.0.can_update_status', true);

        $this->actingAs($visitor, 'sanctum')
            ->getJson('/api/items')
            ->assertOk()
            ->assertJsonPath('data.0.is_anonymous', true)
            ->assertJsonPath('data.0.reporter', null)
            ->assertJsonPath('data.0.status', 'Pending')
            ->assertJsonPath('data.0.can_delete', false)
            ->assertJsonPath('data.0.can_update_status', false);
    }

}
