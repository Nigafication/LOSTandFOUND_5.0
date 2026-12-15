<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\ItemCommentController;
use App\Http\Controllers\LostFoundItemController;
use App\Http\Controllers\PrivateMessageController;
use App\Http\Controllers\UserProfileController;
use Illuminate\Support\Facades\Route;

// Public authentication routes.
Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:5,1');
Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:5,1');

// Public browsing and profiles.
Route::get('/items', [LostFoundItemController::class, 'index']);
Route::get('/items/{item}/comments', [ItemCommentController::class, 'index']);
Route::get('/users/{user}/profile', [UserProfileController::class, 'show']);

// Protected routes.
Route::middleware('auth:sanctum')->group(function () {
    Route::get('/user', [AuthController::class, 'profile']);

    Route::get('/conversations', [PrivateMessageController::class, 'index']);
    Route::post('/users/{user}/conversations', [PrivateMessageController::class, 'start']);
    Route::get('/conversations/{conversation}/messages', [PrivateMessageController::class, 'messages']);
    Route::post('/conversations/{conversation}/messages', [PrivateMessageController::class, 'send']);

    Route::post('/logout', [AuthController::class, 'logout']);

    Route::patch('/profile', [UserProfileController::class, 'update']);

    Route::post('/items', [LostFoundItemController::class, 'store']);
    Route::post('/items/matches', [LostFoundItemController::class, 'matches']);
    Route::post('/items/{item}/comments', [ItemCommentController::class, 'store']);
    Route::delete('/items/{item}', [LostFoundItemController::class, 'destroy']);

    Route::get('/saved-items', [LostFoundItemController::class, 'saved']);
    Route::post('/items/{item}/save', [LostFoundItemController::class, 'save']);
    Route::delete('/items/{item}/save', [LostFoundItemController::class, 'unsave']);
    Route::patch('/items/{item}/status', [LostFoundItemController::class, 'updateStatus']);
});
