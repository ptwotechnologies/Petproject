/**
 * Real-time Chat Integration with End-to-End Encryption
 * Handles encrypted messaging, MongoDB storage, and real-time updates
 */

(function() {
    'use strict';

    // API Base URL
    const API_BASE = window.API_BASE || 'http://localhost:5050/api';

    // Helper function to get auth token
    function getAuthToken() {
        return localStorage.getItem('auth_token_v1') || localStorage.getItem('token');
    }

    // Simple encryption utilities (for demonstration - use stronger encryption in production)
    const ChatEncryption = {
        // Generate a simple key from user IDs (in production, use proper key exchange)
        generateKey(userId1, userId2) {
            const sorted = [userId1, userId2].sort();
            return btoa(sorted.join('-'));
        },

        // Simple XOR encryption (replace with AES in production)
        encrypt(text, key) {
            const keyHash = this.hashKey(key);
            let encrypted = '';
            for (let i = 0; i < text.length; i++) {
                encrypted += String.fromCharCode(text.charCodeAt(i) ^ keyHash.charCodeAt(i % keyHash.length));
            }
            return btoa(encrypted);
        },

        decrypt(encryptedText, key) {
            try {
                const keyHash = this.hashKey(key);
                const decoded = atob(encryptedText);
                let decrypted = '';
                for (let i = 0; i < decoded.length; i++) {
                    decrypted += String.fromCharCode(decoded.charCodeAt(i) ^ keyHash.charCodeAt(i % keyHash.length));
                }
                return decrypted;
            } catch(e) {
                console.error('Decryption failed:', e);
                return '[Encrypted Message]';
            }
        },

        hashKey(key) {
            let hash = 0;
            for (let i = 0; i < key.length; i++) {
                const char = key.charCodeAt(i);
                hash = ((hash << 5) - hash) + char;
                hash = hash & hash;
            }
            return Math.abs(hash).toString(36);
        }
    };

    // Chat Manager Class
    class ChatManager {
        constructor() {
            this.currentUser = null;
            this.activeConversation = null;
            this.conversations = new Map();
            this.messagePollingInterval = null;
            this.pollingRate = 2000; // Poll every 2 seconds
            this.lastMessageTimestamp = {};
            this.init();
        }

        async init() {
            console.log('🚀 Initializing ChatManager...');
            
            // Get current user
            this.currentUser = await this.getCurrentUser();
            if (!this.currentUser) {
                console.error('❌ No user found, redirecting to login');
                window.location.href = '01_login-in.html';
                return;
            }
            
            console.log('✅ Current user:', this.currentUser);

            // Load conversations
            await this.loadConversations();
            
            // Setup event listeners
            this.setupEventListeners();
            
            // Start polling for new messages
            this.startMessagePolling();
            
            console.log('✅ ChatManager initialized successfully');
        }

        async getCurrentUser() {
            // Check if user is stored via API.js (auth_user_v1)
            let userData = localStorage.getItem('auth_user_v1');
            if (!userData) {
                // Fallback to currentUser for backward compatibility
                userData = localStorage.getItem('currentUser');
            }
            
            if (userData) {
                try {
                    return JSON.parse(userData);
                } catch (e) {
                    console.error('Failed to parse user data:', e);
                }
            }
            
            // Try to get from API if we have a token
            const token = localStorage.getItem('auth_token_v1') || localStorage.getItem('token');
            if (token) {
                try {
                    const response = await fetch(`${API_BASE}/auth/me`, {
                        headers: { 'Authorization': `Bearer ${token}` }
                    });
                    if (response.ok) {
                        const user = await response.json();
                        localStorage.setItem('currentUser', JSON.stringify(user));
                        return user;
                    }
                } catch(e) {
                    console.error('Failed to get current user:', e);
                }
            }
            
            return null;
        }

        async loadConversations() {
            try {
                console.log('Loading conversations...');
                const response = await fetch(`${API_BASE}/chats/conversations`, {
                    headers: {
                        'Authorization': `Bearer ${getAuthToken()}`,
                        'Content-Type': 'application/json'
                    }
                });

                console.log('Conversations response status:', response.status);
                
                if (response.ok) {
                    const conversations = await response.json();
                    console.log('Loaded conversations:', conversations);
                    this.renderConversationList(conversations);
                } else {
                    console.log('No conversations found, loading friends...');
                    // If no conversations, try to load friends
                    this.loadFriendsAsConversations();
                }
            } catch(e) {
                console.error('Error loading conversations:', e);
                this.loadFriendsAsConversations();
            }
        }

        async loadFriendsAsConversations() {
            try {
                console.log('📋 Loading friends as conversations...');
                const response = await fetch(`${API_BASE}/friends`, {
                    headers: {
                        'Authorization': `Bearer ${getAuthToken()}`
                    }
                });

                console.log('Friends API response status:', response.status);

                if (response.ok) {
                    const friends = await response.json();
                    console.log('Raw friends data:', friends);
                    
                    if (!friends || friends.length === 0) {
                        console.log('⚠️ No friends found in database');
                        this.renderConversationList([]);
                        return;
                    }
                    
                    console.log(`Found ${friends.length} friends, creating conversations...`);
                    
                    // Create conversations from friends - simpler approach
                    const conversations = friends.map(friend => {
                        const conv = {
                            _id: `conv_${friend.friendId}`,
                            participants: [this.currentUser._id, friend.friendId],
                            friendInfo: {
                                _id: friend.friendId,
                                username: friend.name,
                                name: friend.name,
                                avatar: friend.avatar || 'assets/img/profile.png',
                                isOnline: false
                            },
                            lastMessage: { 
                                text: 'Start a conversation', 
                                timestamp: new Date() 
                            },
                            unreadCount: 0
                        };
                        console.log('Created conversation:', conv);
                        return conv;
                    });
                    
                    console.log('✅ Loaded friends as conversations:', conversations);
                    this.renderConversationList(conversations);
                } else {
                    const errorText = await response.text();
                    console.error('❌ Friends API error:', response.status, errorText);
                    this.renderConversationList([]);
                }
            } catch(e) {
                console.error('❌ Error loading friends:', e);
                this.renderConversationList([]);
            }
        }

        renderConversationList(conversations) {
            const listContainer = document.querySelector('.chat-user-list__body ul');
            if (!listContainer) {
                console.error('❌ Chat user list container not found!');
                return;
            }

            console.log('📝 Rendering conversation list with', conversations?.length || 0, 'conversations');
            listContainer.innerHTML = '';

            if (!conversations || conversations.length === 0) {
                console.log('⚠️ No conversations to display');
                listContainer.innerHTML = `
                    <li class="uk-text-center uk-padding">
                        <div style="padding: 20px;">
                            <div style="font-size: 48px; margin-bottom: 10px;">💬</div>
                            <div style="color: #999; font-size: 14px; line-height: 1.6;">
                                <strong>No conversations yet</strong><br>
                                <a href="07_friends.html" style="color: #F46119;">Add friends</a> to start chatting!
                            </div>
                        </div>
                    </li>
                `;
                return;
            }

            conversations.forEach((conversation, index) => {
                const friendInfo = conversation.friendInfo || conversation.participants.find(p => p._id !== this.currentUser._id);
                const lastMessage = conversation.lastMessage || {};
                
                console.log(`Rendering conversation ${index + 1}:`, {
                    friendName: friendInfo.name,
                    friendId: friendInfo._id,
                    conversationId: conversation._id
                });
                
                const li = document.createElement('li');
                li.innerHTML = `
                    <div class="user-item" data-conversation-id="${conversation._id}" data-friend-id="${friendInfo._id || friendInfo}">
                        <div class="user-item__avatar">
                            <img src="${friendInfo.avatar || 'assets/img/profile.png'}" alt="${friendInfo.username || friendInfo.name || 'User'}">
                            ${friendInfo.isOnline ? '<span class="user-status online"></span>' : ''}
                        </div>
                        <div class="user-item__desc">
                            <div class="user-item__name">${friendInfo.username || friendInfo.name || 'User'}</div>
                            <div class="user-item__text">${this.truncateMessage(lastMessage.text || 'No messages yet')}</div>
                        </div>
                        <div class="user-item__info">
                            <div class="user-item__time">${this.formatTime(lastMessage.timestamp)}</div>
                            ${conversation.unreadCount > 0 ? `<div class="user-item__badge">${conversation.unreadCount}</div>` : ''}
                        </div>
                    </div>
                `;
                listContainer.appendChild(li);
            });
            
            console.log('✅ Conversation list rendered successfully');
        }

        setupEventListeners() {
            // Send message button
            const sendBtn = document.querySelector('.new-send-message-btn');
            const messageInput = document.querySelector('.chat-messages-input');
            
            if (sendBtn) {
                sendBtn.addEventListener('click', () => this.sendMessage());
            }

            if (messageInput) {
                messageInput.addEventListener('keypress', (e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        this.sendMessage();
                    }
                });

                // Auto-resize textarea
                messageInput.addEventListener('input', function() {
                    this.style.height = 'auto';
                    this.style.height = Math.min(this.scrollHeight, 120) + 'px';
                });
            }

            // Conversation selection
            document.addEventListener('click', (e) => {
                const userItem = e.target.closest('.user-item');
                if (userItem && userItem.dataset.conversationId) {
                    this.openConversation(userItem.dataset.conversationId, userItem.dataset.friendId);
                }
            });

            // Emoji button (placeholder)
            const emojiBtn = document.querySelector('.ico_emoji-happy');
            if (emojiBtn) {
                emojiBtn.addEventListener('click', () => {
                    console.log('Emoji picker coming soon!');
                });
            }

            // Gallery button (placeholder)
            const galleryBtn = document.querySelector('.ico_gallery');
            if (galleryBtn) {
                galleryBtn.addEventListener('click', () => {
                    console.log('Media upload coming soon!');
                });
            }
        }

        async openConversation(conversationId, friendId) {
            console.log('📂 Opening conversation:', { conversationId, friendId });
            console.log('Current user ID:', this.currentUser._id);
            
            // Always use the temporary conv_ format for the frontend
            // The server will handle looking up messages by friendId
            if (!conversationId || conversationId === 'undefined') {
                conversationId = `conv_${friendId}`;
            }
            
            this.activeConversation = {
                id: conversationId,
                friendId: friendId
            };

            console.log('Active conversation set:', this.activeConversation);

            // Update header
            const friend = await this.getFriendInfo(friendId);
            this.updateChatHeader(friend);

            // Load messages
            await this.loadMessages(conversationId);

            // Mark as read
            this.markAsRead(conversationId);

            // Highlight active conversation
            document.querySelectorAll('.user-item').forEach(item => item.classList.remove('active'));
            const activeItem = document.querySelector(`[data-conversation-id="${conversationId}"], [data-friend-id="${friendId}"]`);
            if (activeItem) {
                activeItem.classList.add('active');
                console.log('✅ Highlighted active conversation');
            }
        }

        async getFriendInfo(friendId) {
            try {
                const response = await fetch(`${API_BASE}/users/${friendId}`, {
                    headers: {
                        'Authorization': `Bearer ${getAuthToken()}`
                    }
                });
                if (response.ok) {
                    return await response.json();
                }
            } catch(e) {
                console.error('Error getting friend info:', e);
            }
            return { _id: friendId, username: 'User', name: 'User' };
        }

        updateChatHeader(friend) {
            const nameEl = document.querySelector('.chat-messages-head .user-item__name');
            if (nameEl) {
                nameEl.textContent = friend.username || friend.name || 'User';
            }
        }

        async loadMessages(conversationId) {
            console.log('📨 Loading messages for conversation:', conversationId);
            console.log('🔑 Using auth token:', getAuthToken() ? 'Token exists' : 'NO TOKEN!');
            console.log('👤 Current user:', this.currentUser);
            
            try {
                const url = `${API_BASE}/chats/${conversationId}/messages`;
                console.log('🌐 Fetching from:', url);
                
                const response = await fetch(url, {
                    headers: {
                        'Authorization': `Bearer ${getAuthToken()}`
                    }
                });

                console.log('📡 Response status:', response.status, response.statusText);

                if (response.ok) {
                    const data = await response.json();
                    console.log('📬 Received messages data:', data);
                    const messages = data.messages || data || [];
                    console.log('📮 Processing', messages.length, 'messages');
                    
                    if (messages.length > 0) {
                        console.log('📄 First message sample:', messages[0]);
                    }
                    
                    this.renderMessages(messages);
                    
                    // Store last message timestamp
                    if (messages.length > 0) {
                        const lastMsg = messages[messages.length - 1];
                        this.lastMessageTimestamp[conversationId] = new Date(lastMsg.timestamp || lastMsg.ts || Date.now());
                    }
                } else {
                    const errorText = await response.text();
                    console.error('⚠️ API Error:', response.status, errorText);
                    // No messages yet
                    this.renderMessages([]);
                }
            } catch(e) {
                console.error('❌ Error loading messages:', e);
                console.error('Stack:', e.stack);
                this.renderMessages([]);
            }
        }

        renderMessages(messages) {
            const messagesContainer = document.querySelector('.chat-messages-body');
            if (!messagesContainer) return;

            messagesContainer.innerHTML = '';

            if (!messages || messages.length === 0) {
                messagesContainer.innerHTML = `
                    <div class="uk-text-center uk-padding" style="margin: auto;">
                        <div style="font-size: 48px; margin-bottom: 16px; opacity: 0.5;">💬</div>
                        <div style="color: #999; font-size: 15px; line-height: 1.6;">
                            <strong style="color: #666;">No messages yet</strong><br>
                            Start the conversation with your friend!
                        </div>
                    </div>
                `;
                return;
            }

            console.log('📝 Rendering', messages.length, 'messages');
            messages.forEach(message => {
                this.appendMessage(message, false);
            });

            // Scroll to bottom
            setTimeout(() => {
                messagesContainer.scrollTop = messagesContainer.scrollHeight;
            }, 100);
        }

        appendMessage(message, scrollToBottom = true) {
            const messagesContainer = document.querySelector('.chat-messages-body');
            if (!messagesContainer) return;

            // Handle different message formats from MongoDB
            const senderId = message.sender || message.from || message.senderId;
            const isOwn = senderId === this.currentUser._id || senderId === this.currentUser.id;
            
            console.log('💬 Appending message:', {
                text: message.text?.substring(0, 20),
                isOwn,
                senderId,
                currentUserId: this.currentUser._id
            });
            
            // Decrypt message
            const encryptionKey = ChatEncryption.generateKey(this.currentUser._id, this.activeConversation.friendId);
            const decryptedText = message.encrypted 
                ? ChatEncryption.decrypt(message.text, encryptionKey)
                : message.text;

            const messageDiv = document.createElement('div');
            messageDiv.className = `messages-item ${isOwn ? '--your-message' : '--friend-message'}`;
            
            // Handle different timestamp formats
            const timestamp = new Date(message.timestamp || message.ts || Date.now());
            const timeString = timestamp.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
            
            messageDiv.innerHTML = `
                <div class="messages-item__bubble">
                    <div class="messages-item__text">${this.escapeHtml(decryptedText)}</div>
                    <div class="messages-item__meta">
                        <span>${timeString}</span>
                    </div>
                </div>
            `;

            messagesContainer.appendChild(messageDiv);

            if (scrollToBottom) {
                messagesContainer.scrollTop = messagesContainer.scrollHeight;
            }
        }

        async sendMessage() {
            const messageInput = document.querySelector('.chat-messages-input');
            if (!messageInput || !this.activeConversation) return;

            const text = messageInput.value.trim();
            if (!text) return;

            // Encrypt message
            const encryptionKey = ChatEncryption.generateKey(this.currentUser._id, this.activeConversation.friendId);
            const encryptedText = ChatEncryption.encrypt(text, encryptionKey);

            const messageData = {
                conversationId: this.activeConversation.id,
                recipientId: this.activeConversation.friendId,
                text: encryptedText,
                encrypted: true,
                timestamp: new Date().toISOString()
            };

            try {
                const response = await fetch(`${API_BASE}/chats/messages`, {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${getAuthToken()}`,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(messageData)
                });

                if (response.ok) {
                    const savedMessage = await response.json();
                    
                    // Display message immediately
                    this.appendMessage({
                        ...savedMessage,
                        text: encryptedText,
                        encrypted: true,
                        sender: this.currentUser._id
                    });

                    // Clear input
                    messageInput.value = '';
                    messageInput.style.height = 'auto';

                    // Update last message timestamp
                    this.lastMessageTimestamp[this.activeConversation.id] = new Date(savedMessage.timestamp);
                } else {
                    alert('Failed to send message. Please try again.');
                }
            } catch(e) {
                console.error('Error sending message:', e);
                alert('Failed to send message. Please check your connection.');
            }
        }

        startMessagePolling() {
            // Poll for new messages every 2 seconds
            this.messagePollingInterval = setInterval(() => {
                if (this.activeConversation) {
                    this.checkForNewMessages();
                }
            }, this.pollingRate);
        }

        async checkForNewMessages() {
            if (!this.activeConversation) return;

            try {
                const lastTimestamp = this.lastMessageTimestamp[this.activeConversation.id] || new Date(0);
                const response = await fetch(`${API_BASE}/chats/${this.activeConversation.id}/messages?since=${lastTimestamp.toISOString()}`, {
                    headers: {
                        'Authorization': `Bearer ${getAuthToken()}`
                    }
                });

                if (response.ok) {
                    const data = await response.json();
                    const newMessages = data.messages || [];
                    
                    newMessages.forEach(message => {
                        // Only append if it's not from current user (to avoid duplicates)
                        if (message.sender !== this.currentUser._id && message.sender._id !== this.currentUser._id) {
                            this.appendMessage(message);
                        }
                    });

                    // Update timestamp
                    if (newMessages.length > 0) {
                        this.lastMessageTimestamp[this.activeConversation.id] = new Date(newMessages[newMessages.length - 1].timestamp);
                    }
                }
            } catch(e) {
                console.error('Error checking for new messages:', e);
            }
        }

        async markAsRead(conversationId) {
            try {
                await fetch(`${API_BASE}/chats/${conversationId}/read`, {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${getAuthToken()}`
                    }
                });
            } catch(e) {
                console.error('Error marking as read:', e);
            }
        }

        // Utility functions
        truncateMessage(text, maxLength = 40) {
            if (text.length <= maxLength) return text;
            return text.substring(0, maxLength) + '...';
        }

        formatTime(timestamp) {
            if (!timestamp) return '';
            const date = new Date(timestamp);
            const now = new Date();
            const diff = now - date;

            if (diff < 60000) return 'Just now';
            if (diff < 3600000) return Math.floor(diff / 60000) + 'm';
            if (diff < 86400000) return Math.floor(diff / 3600000) + 'h';
            if (diff < 604800000) return Math.floor(diff / 86400000) + 'd';
            
            return date.toLocaleDateString();
        }

        formatMessageTime(timestamp) {
            if (!timestamp) return '';
            const date = new Date(timestamp);
            return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        }

        escapeHtml(text) {
            const div = document.createElement('div');
            div.textContent = text;
            return div.innerHTML;
        }
    }

    // Initialize chat when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            window.chatManager = new ChatManager();
        });
    } else {
        window.chatManager = new ChatManager();
    }

})();
