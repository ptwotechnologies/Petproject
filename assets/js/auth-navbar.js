// Auth Navbar - Display logged-in user in top right
(function(){
  function initAuthNavbar(){
    const headerAction = document.querySelector('.page-header__action');
    if(!headerAction) return;

    const authButtons = headerAction.querySelector('.auth-buttons');
    const authCompact = headerAction.querySelector('.auth-compact');
    let navbarUserWrap = headerAction.querySelector('.navbar-user');
    // Ensure the username button exists on every page with a header (don't duplicate if already present)
    if(!navbarUserWrap){
      navbarUserWrap = document.createElement('div');
      navbarUserWrap.className = 'navbar-user';
      navbarUserWrap.style.display = 'none';
      navbarUserWrap.innerHTML = `
        <button class="uk-button uk-button-small uk-button-default" id="navbar-username-btn">
          <i class="ico_profile"></i> <span id="navbar-username"></span> ▾
        </button>
        <div uk-dropdown="mode: click; pos: bottom-right">
          <ul class="uk-nav uk-dropdown-nav">
            <li><a href="04_profile.html">Profile</a></li>
            <li><a href="#" class="logout-link" data-logout="true">Log Out</a></li>
          </ul>
        </div>`;
      headerAction.appendChild(navbarUserWrap);
    }
    
    // Get current user from localStorage
    const user = typeof API !== 'undefined' && API.getUser ? API.getUser() : null;
    
    if(user && user.email){
      const displayName = user.name || user.email.split('@')[0];
      
      // Update desktop auth buttons
      if(authButtons){
        authButtons.innerHTML = `
          <div class="user-info-navbar">
            <div class="user-avatar-small">
              <img src="assets/img/profile.png" alt="${displayName}">
            </div>
            <div class="user-details">
              <span class="user-name">${displayName}</span>
              <span class="user-email">${user.email}</span>
            </div>
            <button class="uk-button uk-button-small uk-button-default" type="button">Account ▾</button>
          </div>
          <div uk-dropdown="mode: click; pos: bottom-right">
            <ul class="uk-nav uk-dropdown-nav">
              <li><a href="04_profile.html"><i class="ico_user"></i> Profile</a></li>
              <li><a href="08_wallet.html"><i class="ico_wallet"></i> Wallet</a></li>
              <li><a href="06_chats.html"><i class="ico_chat"></i> Messages</a></li>
              <li class="uk-nav-divider"></li>
              <li><a href="#" class="logout-link" data-logout="true"><i class="ico_logout"></i> Logout</a></li>
            </ul>
          </div>
        `;
      }
      
      // Ensure the orange username button is present and filled in
      const nameTarget = headerAction.querySelector('#navbar-username');
      const orangeBtn = headerAction.querySelector('#navbar-username-btn');
      if(nameTarget && !nameTarget.textContent) nameTarget.textContent = displayName;
      if(navbarUserWrap) navbarUserWrap.style.display = '';
      // Ensure orange styling (class is applied via CSS selector on id)
      if(orangeBtn){
        orangeBtn.classList.remove('uk-button-default');
      }

      // Update mobile compact auth
      if(authCompact){
        const btn = authCompact.querySelector('button');
        if(btn){
          btn.textContent = displayName + ' ▾';
          btn.classList.remove('uk-button-default');
          btn.classList.add('uk-button-primary');
        }
        
        const dropdown = authCompact.querySelector('[uk-dropdown] ul');
        if(dropdown){
          dropdown.innerHTML = `
            <li class="uk-nav-header">${user.email}</li>
            <li class="uk-nav-divider"></li>
            <li><a href="04_profile.html"><i class="ico_user"></i> Profile</a></li>
            <li><a href="08_wallet.html"><i class="ico_wallet"></i> Wallet</a></li>
            <li><a href="06_chats.html"><i class="ico_chat"></i> Messages</a></li>
            <li class="uk-nav-divider"></li>
            <li><a href="#" class="logout-link" data-logout="true"><i class="ico_logout"></i> Logout</a></li>
          `;
        }
      }
      
      // Handle logout with event delegation (works even with dynamically added elements)
      document.addEventListener('click', function(e){
        const target = e.target.closest('[data-logout="true"]');
        if(target){
          e.preventDefault();
          e.stopPropagation();
          
          if(confirm('Are you sure you want to logout?')){
            // Use API logout helper if available
            try {
              if(typeof API !== 'undefined' && typeof API.logout === 'function'){
                API.logout();
              } else {
                // Fallback manual cleanup
                localStorage.removeItem('auth_token_v1');
                localStorage.removeItem('auth_user_v1');
                localStorage.removeItem('social_friends_v1');
                localStorage.removeItem('social_chats_v1');
                localStorage.removeItem('social_ui_v1');
              }
              
              // Redirect to login page
              setTimeout(() => {
                window.location.href = '01_login-in.html';
              }, 100);
            } catch(err){
              console.error('Logout error:', err);
              // Force redirect anyway
              window.location.href = '01_login-in.html';
            }
          }
        }
      }, true); // Use capture phase to ensure we catch the event
    } else {
      // Not logged in: show legacy auth where present, hide username button
      if(authButtons) authButtons.style.display = '';
      if(authCompact) authCompact.style.display = '';
      if(navbarUserWrap) navbarUserWrap.style.display = 'none';
    }
  }
  
  // Initialize when DOM is ready
  if(document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', initAuthNavbar);
  } else {
    initAuthNavbar();
  }
})();
