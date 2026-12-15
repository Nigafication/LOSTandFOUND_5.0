<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('item_comments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('lost_found_item_id')
                ->constrained('lost_found_items')
                ->cascadeOnDelete();
            $table->foreignId('user_id')
                ->constrained()
                ->cascadeOnDelete();
            $table->text('body');
            $table->timestamps();

            $table->index(['lost_found_item_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('item_comments');
    }
};
