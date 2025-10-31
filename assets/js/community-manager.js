// Community/Groups Management - WhatsApp-style communities with admin-only posting
(function(){
  async function initCommunityPage(){
    if(!document.body.classList.contains('page-community')) return;
    
    const groupsGrid = document.querySelector('.page-community .uk-grid');
    const createBtn = document.getElementById('create-community-btn');
    
    async function loadGroups(){
      try {
        const allGroups = await API.groups();
        const myGroups = await API.myGroups();
        const myGroupIds = myGroups.map(g => g._id);
        renderGroups(allGroups, myGroupIds);
      } catch(e){
        console.error('Failed to load groups:', e);
        if(groupsGrid) groupsGrid.innerHTML = '<div class="uk-text-center uk-text-muted">Failed to load communities</div>';
      }
    }
    
    function renderGroups(groups, myGroupIds){
      if(!groupsGrid) return;
      if(!groups || groups.length === 0){
        groupsGrid.innerHTML = '<div class="uk-width-1-1"><div class="uk-text-center uk-text-muted uk-padding">No communities yet. Create one to get started!</div></div>';
        return;
      }
      
      const currentUser = API.getUser();
      
      groupsGrid.innerHTML = groups.map(g => {
        const isMember = myGroupIds.includes(g._id);
        const isAdmin = currentUser && g.adminId === currentUser.id;
        
        return `
          <div>
            <div class="user-item community-item" data-group-id="${g._id}">
              <div class="user-item__avatar">
                <img src="${g.avatar || 'assets/img/c1.jpg'}" alt="${g.name}">
                ${isAdmin ? '<span class="admin-badge" title="You are admin">👑</span>' : ''}
              </div>
              <div class="user-item__box">
                <div class="user-item__name">
                  <a href="06_chats.html" class="open-group-chat" data-group-id="${g._id}">${g.name}</a>
                </div>
                <div class="user-item__playing">${g.description || 'No description'}</div>
                <div class="uk-text-muted uk-text-small">${g.members ? g.members.length : 0} members • ${isAdmin ? 'Admin' : isMember ? 'Member' : 'Not a member'}</div>
              </div>
              <div class="user-item__more">
                ${!isMember ? `
                  <button class="join-group-btn uk-button uk-button-primary uk-button-small" data-group-id="${g._id}">
                    Join
                  </button>
                ` : isAdmin ? `
                  <span class="uk-text-success">Admin</span>
                ` : `
                  <button class="leave-group-btn uk-button uk-button-danger uk-button-small" data-group-id="${g._id}">
                    Leave
                  </button>
                `}
              </div>
            </div>
          </div>
        `;
      }).join('');
      
      // Add click handlers for opening group chats
      document.querySelectorAll('.open-group-chat').forEach(link => {
        link.addEventListener('click', (e) => {
          e.preventDefault();
          const groupId = e.currentTarget.dataset.groupId;
          try {
            const ui = JSON.parse(localStorage.getItem('social_ui_v1') || '{}');
            ui.currentThread = `group:${groupId}`;
            localStorage.setItem('social_ui_v1', JSON.stringify(ui));
          } catch(err){}
          window.location.href = '06_chats.html';
        });
      });
      
      // Join group handlers
      document.querySelectorAll('.join-group-btn').forEach(btn => {
        btn.addEventListener('click', async (e) => {
          const groupId = e.currentTarget.dataset.groupId;
          try {
            btn.disabled = true;
            btn.textContent = 'Joining...';
            await API.joinGroup(groupId);
            alert('Joined community successfully!');
            await loadGroups();
          } catch(err){
            alert('Failed to join: ' + err.message);
            btn.disabled = false;
            btn.textContent = 'Join';
          }
        });
      });
      
      // Leave group handlers
      document.querySelectorAll('.leave-group-btn').forEach(btn => {
        btn.addEventListener('click', async (e) => {
          const groupId = e.currentTarget.dataset.groupId;
          if(!confirm('Are you sure you want to leave this community?')) return;
          
          try {
            btn.disabled = true;
            btn.textContent = 'Leaving...';
            await API.leaveGroup(groupId);
            alert('Left community');
            await loadGroups();
          } catch(err){
            alert('Failed to leave: ' + err.message);
            btn.disabled = false;
            btn.textContent = 'Leave';
          }
        });
      });
    }
    
    // Create community
    if(createBtn){
      createBtn.addEventListener('click', async () => {
        const name = prompt('Community name:');
        if(!name) return;
        
        const description = prompt('Community description (optional):');
        
        try {
          createBtn.disabled = true;
          createBtn.textContent = 'Creating...';
          const newGroup = await API.createGroup(name, description || '', '');
          alert(`Community "${name}" created! You are the admin.`);
          await loadGroups();
        } catch(err){
          alert('Failed to create community: ' + err.message);
        } finally {
          createBtn.disabled = false;
          createBtn.textContent = 'Create Community';
        }
      });
    }
    
    // Initial load
    await loadGroups();
  }
  
  // Initialize when DOM is ready
  if(document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', initCommunityPage);
  } else {
    initCommunityPage();
  }
})();
