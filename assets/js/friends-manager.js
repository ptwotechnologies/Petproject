// Friends Management - Real functionality with API integration
(function(){
  async function initFriendsPage(){
    if(!document.body.classList.contains('page-friends')) return;
    
  const friendsGrid = document.getElementById('friends-grid');
    const requestsList = document.querySelector('.friend-requests-list');
    const searchInput = document.getElementById('friend-search-input');
    const addFriendBtn = document.getElementById('add-friend-btn');
    const searchResults = document.getElementById('search-results');

    // Initial load
    await loadFriends();
    await loadRequests();
    
    // Load friends and requests from API
    async function loadFriends(){
      try {
        const friends = await API.friends();
        renderFriends(friends);
      } catch(e){
        console.error('Failed to load friends:', e);
        if(friendsGrid) friendsGrid.innerHTML = '<div class="uk-text-center uk-text-muted">Failed to load friends</div>';
      }
    }
    
    async function loadRequests(){
      try {
        const requests = await API.requests();
        renderRequests(requests);
      } catch(e){
        console.error('Failed to load friend requests:', e);
      }
    }
    
    function renderFriends(friends){
      if(!friendsGrid) return;
      if(!friends || friends.length === 0){
        friendsGrid.innerHTML = '<div class="uk-width-1-1"><div class="uk-text-center uk-text-muted uk-padding">No friends yet. Add some friends to get started!</div></div>';
        return;
      }
      
      friendsGrid.innerHTML = friends.map(f => `
        <div>
          <div class="user-item ${f.online?'--active':''}" data-friend-id="${f.friendId}">
            <div class="user-item__avatar">
              <img src="${f.avatar || 'assets/img/profile.png'}" alt="${f.name}">
            </div>
            <div class="user-item__box">
              <div class="user-item__name">
                <a href="06_chats.html" class="open-chat" data-friend-id="${f.friendId}">${f.name}</a>
              </div>
              <div class="user-item__playing">${f.online ? '<span class="uk-text-success">● Online</span>' : '<span class="uk-text-muted">Offline</span>'}</div>
            </div>
            <div class="user-item__more">
              <button class="ico_more" title="More" type="button"></button>
              <div uk-dropdown="mode: click; pos: bottom-right">
                <ul class="uk-nav uk-dropdown-nav">
                  <li><a href="06_chats.html" class="open-chat" data-friend-id="${f.friendId}"><i class="ico_chat"></i> Send Message</a></li>
                  <li><a href="04_profile.html?user=${f.friendId}"><i class="ico_user"></i> View Profile</a></li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      `).join('');
      
      // Add click handlers for opening chats
      document.querySelectorAll('.open-chat').forEach(link => {
        link.addEventListener('click', (e) => {
          e.preventDefault();
          const friendId = e.currentTarget.dataset.friendId;
          // Store current thread in localStorage for chat page
          try {
            const ui = JSON.parse(localStorage.getItem('social_ui_v1') || '{}');
            ui.currentThread = friendId;
            localStorage.setItem('social_ui_v1', JSON.stringify(ui));
          } catch(err){}
          // Use location.replace to avoid back button confusion
          window.location.replace('06_chats.html');
        });
      });
    }
    
    function renderRequests(requests){
      if(!requestsList) return;
      if(!requests || requests.length === 0){
        requestsList.innerHTML = '<li class="uk-text-muted uk-padding-small">No pending requests</li>';
        return;
      }
      
      requestsList.innerHTML = requests.map(r => `
        <li class="friend-requests-item" data-request-id="${r._id}">
          <div class="friend-requests-item__avatar">
            <img src="${r.avatar || 'assets/img/profile.png'}" alt="${r.fromName}">
          </div>
          <div class="friend-requests-item__name">${r.fromName}</div>
          <div class="friend-requests-item__action">
            <button class="confirm ico_tick-circle" type="button" title="Accept" data-request-id="${r._id}"></button>
            <button class="reject ico_trash" type="button" title="Reject" data-request-id="${r._id}"></button>
          </div>
        </li>
      `).join('');
      
      // Add event listeners for accept/reject
      requestsList.querySelectorAll('.confirm').forEach(btn => {
        btn.addEventListener('click', async (e) => {
          const id = e.currentTarget.dataset.requestId;
          try {
            btn.disabled = true;
            await API.acceptRequest(id);
            alert('Friend request accepted!');
            await loadFriends();
            await loadRequests();
          } catch(err){
            alert('Failed to accept request: ' + err.message);
            btn.disabled = false;
          }
        });
      });
      
      requestsList.querySelectorAll('.reject').forEach(btn => {
        btn.addEventListener('click', async (e) => {
          const id = e.currentTarget.dataset.requestId;
          try {
            btn.disabled = true;
            await API.rejectRequest(id);
            await loadRequests();
          } catch(err){
            alert('Failed to reject request: ' + err.message);
            btn.disabled = false;
          }
        });
      });
    }
    
    // Add friend via search input: email direct or unique match by name/username
    if(addFriendBtn){
      addFriendBtn.addEventListener('click', async () => {
        const q = (searchInput && searchInput.value || '').trim();
        if(!q){
          searchResults.innerHTML = '<p class="uk-text-danger uk-text-center">Enter a pet username or email in the box</p>';
          return;
        }
        // Simple email regex check
        const isEmail = /.+@.+\..+/.test(q);
        try {
          if(isEmail){
            await API.sendFriendRequest(q);
            searchResults.innerHTML = '<p class="uk-text-success uk-text-center">Request sent</p>';
            await loadRequests();
            return;
          }
          // Not an email: search users in-site
          searchResults.innerHTML = '<div class="uk-text-center uk-text-muted">Searching...</div>';
          const users = await API.searchUsers(q);
          if(!users.length){
            searchResults.innerHTML = '<p class="uk-text-danger uk-text-center">No users found</p>';
            return;
          }
          if(users.length === 1){
            const userEmail = users[0].email;
            await API.sendFriendRequest(userEmail);
            searchResults.innerHTML = '<p class="uk-text-success uk-text-center">Request sent to ' + (users[0].name || userEmail) + '</p>';
            await loadRequests();
            return;
          }
          // Multiple matches: render list with add buttons
          searchResults.innerHTML = users.map(u=>`
            <div class="user-item" data-user-id="${u._id}">
              <div class="user-item__avatar"><img src="${u.avatar || 'assets/img/profile.png'}" alt="${u.name || u.email}"></div>
              <div class="user-item__box">
                <div class="user-item__name">${u.name || u.email}</div>
                <div class="user-item__email uk-text-muted">${u.email}</div>
              </div>
              <div class="user-item__more">
                <button class="uk-button uk-button-primary uk-button-small add-friend-btn" data-user-email="${u.email}"><i class="ico_user"></i> Add Friend</button>
              </div>
            </div>
          `).join('');
          searchResults.querySelectorAll('.add-friend-btn').forEach(btn=>{
            btn.addEventListener('click', async function(){
              const userEmail = btn.dataset.userEmail;
              try {
                await API.sendFriendRequest(userEmail);
                btn.disabled = true;
                btn.textContent = 'Request Sent';
                await loadRequests();
              } catch(err){
                alert('Failed to send request: ' + (err.message || err));
              }
            });
          });
        } catch(err){
          searchResults.innerHTML = '<p class="uk-text-danger uk-text-center">' + (err.message || 'Error sending request') + '</p>';
        }
      });
    }
    
    // Search users functionality
    if(searchUsersBtn){
      searchUsersBtn.addEventListener('click', () => {
        // Open the modal
        UIkit.modal(document.getElementById('modal-search-users')).show();
      });
    }
    
    // User search in modal
    if(userSearchInput && searchResults){
      // Inline search users (in-page, not modal)
      if(searchInput && searchResults){
        searchInput.addEventListener('input', async function(){
          const q = searchInput.value.trim();
          if(!q){
            searchResults.innerHTML = '';
            return;
          }
          searchResults.innerHTML = '<div class="uk-text-center uk-text-muted">Searching...</div>';
          try {
            const users = await API.searchUsers(q);
            if(!users.length){
              searchResults.innerHTML = '<p class="uk-text-muted uk-text-center">No users found</p>';
              return;
            }
            searchResults.innerHTML = users.map(u=>`
              <div class="user-item" data-user-id="${u._id}">
                <div class="user-item__avatar"><img src="${u.avatar || 'assets/img/profile.png'}" alt="${u.name}"></div>
                <div class="user-item__box">
                  <div class="user-item__name">${u.name || u.email}</div>
                  <div class="user-item__email uk-text-muted">${u.email}</div>
                </div>
                <div class="user-item__more">
                  <button class="uk-button uk-button-primary uk-button-small add-friend-btn" data-user-id="${u._id}" data-user-email="${u.email}"><i class="ico_user"></i> Add Friend</button>
                </div>
              </div>
            `).join('');
            // Add friend button handlers
            searchResults.querySelectorAll('.add-friend-btn').forEach(btn=>{
              btn.addEventListener('click', async function(){
                const userEmail = btn.dataset.userEmail;
                try {
                  await API.sendFriendRequest(userEmail);
                  btn.disabled = true;
                  btn.textContent = 'Request Sent';
                  await loadRequests();
                } catch(err){
                  alert('Failed to send request: ' + (err.message || err));
                }
              });
            });
          } catch(err){
            searchResults.innerHTML = '<p class="uk-text-danger uk-text-center">Error searching users</p>';
          }
        });
      }
// ...existing code...
      searchResults.querySelectorAll('.send-request-btn').forEach(btn => {
        btn.addEventListener('click', async (e) => {
          const email = e.currentTarget.dataset.userEmail;
          const name = e.currentTarget.dataset.userName;
          
          if(!confirm(`Send friend request to ${name}?`)) return;
          
          try {
            btn.disabled = true;
            btn.textContent = 'Sending...';
            await API.sendFriendRequest(email);
            alert(`Friend request sent to ${name}!`);
            btn.textContent = 'Request Sent';
            btn.classList.remove('uk-button-primary');
            btn.classList.add('uk-button-default');
          } catch(err){
            alert('Failed to send request: ' + err.message);
            btn.disabled = false;
            btn.textContent = 'Add Friend';
          }
        });
      });
    }
    
    // Search functionality (filter existing friends)
    if(searchInput){
      let searchTimeout;
      searchInput.addEventListener('input', (e) => {
        clearTimeout(searchTimeout);
        const query = e.target.value.trim().toLowerCase();
        
        searchTimeout = setTimeout(async () => {
          if(!query){
            await loadFriends();
            return;
          }
          
          try {
            const friends = await API.friends();
            const filtered = friends.filter(f => 
              f.name.toLowerCase().includes(query) || 
              (f.email && f.email.toLowerCase().includes(query))
            );
            renderFriends(filtered);
          } catch(err){
            console.error('Search failed:', err);
          }
        }, 300);
      });
    }
    
    // Initial load
    await loadFriends();
    await loadRequests();
  }
  
  // Initialize when DOM is ready
  if(document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', initFriendsPage);
  } else {
    initFriendsPage();
  }
})();
