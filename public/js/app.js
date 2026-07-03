// ================= STATE & CONSTANTS =================
const STATE = {
  token: localStorage.getItem('jwt_token') || null,
  user: null,
  activeView: 'feed-explore', // 'feed-explore', 'feed-following', 'profile-<username>'
  activeProfileUser: null,    // User object of currently viewed profile
};

// API Helper
async function apiRequest(endpoint, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  if (STATE.token) {
    headers['Authorization'] = `Bearer ${STATE.token}`;
  }

  const config = {
    ...options,
    headers,
  };

  const response = await fetch(endpoint, config);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || 'Something went wrong.');
  }

  return data;
}

// ================= DOM SELECTORS =================
const DOM = {
  app: document.getElementById('app'),
  renderView: document.getElementById('render-view'),
  feedSkeleton: document.getElementById('feed-skeleton'),
  
  // Navigation & Pill elements
  sidebar: document.getElementById('app-sidebar'),
  sidebarUserPill: document.getElementById('sidebar-user-pill'),
  sidebarUserAvatar: document.getElementById('sidebar-user-avatar'),
  sidebarUserUsername: document.getElementById('sidebar-user-username'),
  navBtnCreate: document.getElementById('nav-btn-create'),
  navBtnMyProfile: document.getElementById('nav-btn-my-profile'),
  navBtnLoginTrigger: document.getElementById('nav-btn-login-trigger'),
  btnLogout: document.getElementById('btn-logout'),
  
  // Mobile elements
  mobileHeader: document.querySelector('.mobile-header'),
  mobileCreatePostBtn: document.getElementById('mobile-create-post-btn'),
  mobileNavProfile: document.getElementById('mobile-nav-profile'),

  // Modals
  authModal: document.getElementById('auth-modal'),
  authModalClose: document.getElementById('auth-modal-close'),
  loginView: document.getElementById('login-view'),
  registerView: document.getElementById('register-view'),
  loginForm: document.getElementById('login-form'),
  registerForm: document.getElementById('register-form'),
  loginError: document.getElementById('login-error'),
  registerError: document.getElementById('register-error'),
  switchToRegister: document.getElementById('switch-to-register'),
  switchToLogin: document.getElementById('switch-to-login'),

  createPostModal: document.getElementById('create-post-modal'),
  createPostClose: document.getElementById('create-post-close'),
  createPostForm: document.getElementById('create-post-form'),
  createPostError: document.getElementById('create-post-error'),
  postContent: document.getElementById('post-content'),
  postImageInput: document.getElementById('post-image-input'),
  postImagePreviewBox: document.getElementById('post-image-preview-box'),
  postImagePreview: document.getElementById('post-image-preview'),
  removePostImage: document.getElementById('remove-post-image'),

  editProfileModal: document.getElementById('edit-profile-modal'),
  editProfileClose: document.getElementById('edit-profile-close'),
  editProfileForm: document.getElementById('edit-profile-form'),
  editProfileError: document.getElementById('edit-profile-error'),
  profileEditAvatarPreview: document.getElementById('profile-edit-avatar-preview'),
  profileAvatarInput: document.getElementById('profile-avatar-input'),
  profileBio: document.getElementById('profile-bio'),

  // Widgets
  widgetSearchInput: document.getElementById('widget-search-input'),
  searchResultsDropdown: document.getElementById('search-results-dropdown'),
  widgetSuggestionsList: document.getElementById('widget-suggestions-list'),
};

// ================= INITIALIZATION =================
document.addEventListener('DOMContentLoaded', async () => {
  setupEventListeners();
  await initAuth();
  lucide.createIcons();
});

// ================= AUTHENTICATION LOGIC =================
async function initAuth() {
  if (STATE.token) {
    try {
      showLoading(true);
      const data = await apiRequest('/api/auth/me');
      STATE.user = data.user;
      setupUIForAuthenticatedUser();
      await navigateTo('feed-explore');
    } catch (error) {
      console.error('Auth verification failed. Logging out.', error);
      logout();
    } finally {
      showLoading(false);
    }
  } else {
    setupUIForGuestUser();
    await navigateTo('feed-explore');
  }
}

function setupUIForAuthenticatedUser() {
  document.querySelectorAll('.auth-only').forEach(el => el.classList.remove('hidden'));
  document.querySelectorAll('.guest-only').forEach(el => el.classList.add('hidden'));

  // Update user pill in sidebar
  if (STATE.user) {
    DOM.sidebarUserAvatar.src = STATE.user.avatarUrl;
    DOM.sidebarUserUsername.textContent = STATE.user.username;
  }
  
  loadSuggestionsWidget();
}

function setupUIForGuestUser() {
  document.querySelectorAll('.auth-only').forEach(el => el.classList.add('hidden'));
  document.querySelectorAll('.guest-only').forEach(el => el.classList.remove('hidden'));
  STATE.user = null;
  STATE.token = null;
  localStorage.removeItem('jwt_token');
}

function logout() {
  setupUIForGuestUser();
  navigateTo('feed-explore');
}

// ================= EVENT LISTENERS =================
function setupEventListeners() {
  // Navigation Links
  document.querySelectorAll('[data-view]').forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const targetView = link.getAttribute('data-view');
      navigateTo(targetView);
      
      // Update active state in nav link
      document.querySelectorAll('[data-view]').forEach(item => {
        if (item.getAttribute('data-view') === targetView) {
          item.classList.add('active');
        } else {
          item.classList.remove('active');
        }
      });
    });
  });

  // Sidebar footer user click navigates to profile
  DOM.sidebarUserPill.addEventListener('click', () => {
    if (STATE.user) navigateTo(`profile-${STATE.user.username}`);
  });
  
  DOM.mobileNavProfile.addEventListener('click', (e) => {
    e.preventDefault();
    if (STATE.user) navigateTo(`profile-${STATE.user.username}`);
  });

  // Logout Click
  DOM.btnLogout.addEventListener('click', logout);

  // Modals Visibility triggers
  DOM.navBtnLoginTrigger.addEventListener('click', () => showModal(DOM.authModal, true));
  DOM.authModalClose.addEventListener('click', () => showModal(DOM.authModal, false));
  DOM.switchToRegister.addEventListener('click', () => toggleAuthView(false));
  DOM.switchToLogin.addEventListener('click', () => toggleAuthView(true));

  DOM.navBtnCreate.addEventListener('click', () => showModal(DOM.createPostModal, true));
  DOM.mobileCreatePostBtn.addEventListener('click', () => showModal(DOM.createPostModal, true));
  DOM.createPostClose.addEventListener('click', () => showModal(DOM.createPostModal, false));

  DOM.editProfileClose.addEventListener('click', () => showModal(DOM.editProfileModal, false));

  // Forms Submissions
  DOM.loginForm.addEventListener('submit', handleLogin);
  DOM.registerForm.addEventListener('submit', handleRegister);
  DOM.createPostForm.addEventListener('submit', handleCreatePost);
  DOM.editProfileForm.addEventListener('submit', handleEditProfile);

  // File Upload Previews
  DOM.postImageInput.addEventListener('change', handlePostImagePreview);
  DOM.removePostImage.addEventListener('click', clearPostImagePreview);

  DOM.profileAvatarInput.addEventListener('change', handleProfileAvatarPreview);

  // Autocomplete Search input
  let searchTimeout = null;
  DOM.widgetSearchInput.addEventListener('input', () => {
    clearTimeout(searchTimeout);
    const query = DOM.widgetSearchInput.value.trim();
    if (query === '') {
      DOM.searchResultsDropdown.classList.add('hidden');
      return;
    }

    searchTimeout = setTimeout(async () => {
      try {
        const data = await apiRequest(`/api/users/search/query?q=${encodeURIComponent(query)}`);
        renderSearchResults(data.users);
      } catch (err) {
        console.error('Search error:', err);
      }
    }, 300);
  });

  // Close search dropdown on click outside
  document.addEventListener('click', (e) => {
    if (!DOM.widgetSearchInput.contains(e.target) && !DOM.searchResultsDropdown.contains(e.target)) {
      DOM.searchResultsDropdown.classList.add('hidden');
    }
  });
}

// ================= MODAL CONTROLS =================
function showModal(modalElement, isVisible) {
  if (isVisible) {
    modalElement.classList.remove('hidden');
  } else {
    modalElement.classList.add('hidden');
    // Clean up error states when closing modals
    const errorAlert = modalElement.querySelector('.alert-error');
    if (errorAlert) errorAlert.classList.add('hidden');
  }
}

function toggleAuthView(showLogin) {
  if (showLogin) {
    DOM.loginView.classList.remove('hidden');
    DOM.registerView.classList.add('hidden');
  } else {
    DOM.loginView.classList.add('hidden');
    DOM.registerView.classList.remove('hidden');
  }
}

// ================= NAVIGATION ROUTING =================
async function navigateTo(viewName) {
  STATE.activeView = viewName;
  DOM.renderView.innerHTML = '';
  
  if (viewName === 'feed-explore') {
    await renderFeed('explore');
  } else if (viewName === 'feed-following') {
    if (!STATE.token) {
      showModal(DOM.authModal, true);
      await navigateTo('feed-explore');
    } else {
      await renderFeed('following');
    }
  } else if (viewName.startsWith('profile-')) {
    const username = viewName.substring(8);
    await renderProfile(username);
  }
  
  lucide.createIcons();
}

function showLoading(isLoading) {
  if (isLoading) {
    DOM.feedSkeleton.classList.remove('hidden');
  } else {
    DOM.feedSkeleton.classList.add('hidden');
  }
}

// ================= RENDER FEEDS =================
async function renderFeed(feedType) {
  try {
    showLoading(true);
    
    // Guest gets explore feed only, but request it without auth token
    const endpoint = `/api/posts?feed=${feedType}`;
    const data = await apiRequest(endpoint);

    if (data.posts.length === 0) {
      DOM.renderView.innerHTML = `
        <div class="empty-feed-card fade-in">
          <i data-lucide="sparkles" class="empty-icon"></i>
          <h3>No posts found</h3>
          <p>${feedType === 'following' ? 'Start following other users to see their updates here.' : 'Be the first to publish a post!'}</p>
        </div>
      `;
      return;
    }

    const feedHtml = data.posts.map(post => createPostCardHTML(post)).join('');
    DOM.renderView.innerHTML = `<div class="feed-list">${feedHtml}</div>`;
    
    // Bind post actions
    setupPostInteractionListeners();
  } catch (error) {
    console.error('Load Feed error:', error);
    DOM.renderView.innerHTML = `
      <div class="alert-error">Failed to load feed: ${error.message}</div>
    `;
  } finally {
    showLoading(false);
  }
}

function createPostCardHTML(post) {
  const isOwner = STATE.user && STATE.user.id === post.userId;
  const timeFormatted = formatTime(post.createdAt);
  
  let deleteBtnHtml = '';
  if (isOwner) {
    deleteBtnHtml = `
      <button class="btn-delete-post" data-post-id="${post.id}" title="Delete Post">
        <i data-lucide="trash-2"></i>
      </button>
    `;
  }

  let postImageHtml = '';
  if (post.imageUrl) {
    postImageHtml = `<img src="${post.imageUrl}" alt="Post Media" class="post-image">`;
  }

  const likeClass = post.isLiked ? 'liked' : '';
  
  return `
    <article class="post-card fade-in" id="post-${post.id}">
      <div class="post-header">
        <div class="post-author" onclick="navigateTo('profile-${post.user.username}')">
          <img src="${post.user.avatarUrl}" alt="${post.user.username}" class="avatar-md">
          <div>
            <div class="post-author-name">@${post.user.username}</div>
            <div class="post-meta">${timeFormatted}</div>
          </div>
        </div>
        ${deleteBtnHtml}
      </div>

      <div class="post-content">${escapeHTML(post.content)}</div>
      ${postImageHtml}

      <div class="post-actions">
        <button class="action-btn like-btn ${likeClass}" data-post-id="${post.id}">
          <i data-lucide="heart"></i>
          <span class="like-count">${post.likesCount}</span>
        </button>
        <button class="action-btn comment-btn" data-post-id="${post.id}">
          <i data-lucide="message-square"></i>
          <span class="comment-count">${post.commentsCount}</span>
        </button>
      </div>

      <!-- Comments Panel -->
      <div class="comments-section hidden" id="comments-panel-${post.id}">
        <div class="comment-input-wrapper">
          <textarea placeholder="Write a comment..." class="comment-textarea" id="comment-input-${post.id}"></textarea>
          <button class="btn-send-comment" data-post-id="${post.id}">
            <i data-lucide="send" style="color:white; width:18px; height:18px;"></i>
          </button>
        </div>
        <div class="comments-list" id="comments-list-${post.id}">
          <!-- Comments rendered here -->
        </div>
      </div>
    </article>
  `;
}

// ================= POST ACTIONS & INTERACTIONS =================
function setupPostInteractionListeners() {
  // Likes Toggles
  document.querySelectorAll('.like-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (!STATE.token) {
        showModal(DOM.authModal, true);
        return;
      }
      const postId = btn.getAttribute('data-post-id');
      try {
        const data = await apiRequest(`/api/posts/${postId}/like`, { method: 'POST' });
        
        // Update Count & Heart style
        const countSpan = btn.querySelector('.like-count');
        countSpan.textContent = data.likesCount;
        
        if (data.isLiked) {
          btn.classList.add('liked');
          // Update Lucide icon
          btn.querySelector('i').setAttribute('fill', '#f43f5e');
          btn.querySelector('i').setAttribute('stroke', '#f43f5e');
        } else {
          btn.classList.remove('liked');
          btn.querySelector('i').removeAttribute('fill');
          btn.querySelector('i').setAttribute('stroke', 'currentColor');
        }
      } catch (err) {
        console.error('Like error:', err);
      }
    });
  });

  // Comments Toggle Panel
  document.querySelectorAll('.comment-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (!STATE.token) {
        showModal(DOM.authModal, true);
        return;
      }
      const postId = btn.getAttribute('data-post-id');
      const panel = document.getElementById(`comments-panel-${postId}`);
      
      if (panel.classList.contains('hidden')) {
        panel.classList.remove('hidden');
        await loadComments(postId);
      } else {
        panel.classList.add('hidden');
      }
    });
  });

  // Send Comment buttons
  document.querySelectorAll('.btn-send-comment').forEach(btn => {
    btn.addEventListener('click', async () => {
      const postId = btn.getAttribute('data-post-id');
      const textarea = document.getElementById(`comment-input-${postId}`);
      const content = textarea.value.trim();
      
      if (content === '') return;

      try {
        const data = await apiRequest(`/api/comments/post/${postId}`, {
          method: 'POST',
          body: JSON.stringify({ content })
        });
        
        textarea.value = '';
        
        // Reload comments and update count
        await loadComments(postId);
        
        // Update post comment indicator
        const card = document.getElementById(`post-${postId}`);
        const countSpan = card.querySelector('.comment-count');
        countSpan.textContent = parseInt(countSpan.textContent) + 1;
      } catch (err) {
        console.error('Comment send error:', err);
      }
    });
  });

  // Delete Posts
  document.querySelectorAll('.btn-delete-post').forEach(btn => {
    btn.addEventListener('click', async () => {
      const postId = btn.getAttribute('data-post-id');
      if (confirm('Are you sure you want to delete this post?')) {
        try {
          await apiRequest(`/api/posts/${postId}`, { method: 'DELETE' });
          const card = document.getElementById(`post-${postId}`);
          card.classList.add('fade-out');
          setTimeout(() => card.remove(), 300);
        } catch (err) {
          alert('Failed to delete post: ' + err.message);
        }
      }
    });
  });
}

async function loadComments(postId) {
  const container = document.getElementById(`comments-list-${postId}`);
  container.innerHTML = '<div style="font-size:0.8rem; color:var(--text-muted);">Loading comments...</div>';

  try {
    const data = await apiRequest(`/api/comments/post/${postId}`);
    if (data.comments.length === 0) {
      container.innerHTML = '<div style="font-size:0.8rem; color:var(--text-muted); padding: 0.5rem 0;">No comments yet.</div>';
      return;
    }

    container.innerHTML = data.comments.map(c => {
      const isCommentOwner = STATE.user && STATE.user.id === c.userId;
      const isPostOwner = STATE.activeProfileUser && STATE.activeProfileUser.id === STATE.user.id; 
      
      let deleteHtml = '';
      if (isCommentOwner) {
        deleteHtml = `<span class="btn-delete-comment" onclick="handleDeleteComment(${c.id}, ${postId})">Delete</span>`;
      }

      return `
        <div class="comment-item" id="comment-${c.id}">
          <img src="${c.user.avatarUrl}" alt="${c.user.username}" class="avatar-sm">
          <div class="comment-body">
            <div>
              <span class="comment-author-name" onclick="navigateTo('profile-${c.user.username}')" style="cursor:pointer;">@${c.user.username}</span>
              <span class="comment-text">${escapeHTML(c.content)}</span>
            </div>
            <div class="comment-meta">${formatTime(c.createdAt)}</div>
          </div>
          ${deleteHtml}
        </div>
      `;
    }).join('');
  } catch (err) {
    container.innerHTML = '<div class="alert-error">Failed to load comments.</div>';
  }
}

// Exposed globally to handle inline onclick
window.handleDeleteComment = async (commentId, postId) => {
  if (confirm('Delete this comment?')) {
    try {
      await apiRequest(`/api/comments/${commentId}`, { method: 'DELETE' });
      document.getElementById(`comment-${commentId}`).remove();
      
      // Update count on post
      const card = document.getElementById(`post-${postId}`);
      const countSpan = card.querySelector('.comment-count');
      countSpan.textContent = Math.max(0, parseInt(countSpan.textContent) - 1);
    } catch (err) {
      alert('Delete comment failed: ' + err.message);
    }
  }
};

// ================= USER PROFILES RENDERING =================
async function renderProfile(username) {
  try {
    showLoading(true);
    const data = await apiRequest(`/api/users/${username}`);
    STATE.activeProfileUser = data.user;

    const u = data.user;
    const isSelf = u.isSelf;
    
    let profileActionBtn = '';
    if (isSelf) {
      profileActionBtn = `
        <button class="btn btn-secondary" id="profile-edit-btn">
          <i data-lucide="edit-3" style="width:16px; height:16px; margin-right:6px;"></i> Edit Profile
        </button>
      `;
    } else {
      const followClass = u.isFollowing ? 'following' : 'follow-btn';
      profileActionBtn = `
        <button class="btn btn-primary btn-follow ${followClass}" data-user-id="${u.id}" id="profile-follow-btn"></button>
      `;
    }

    const postsHtml = data.posts.length > 0 
      ? data.posts.map(post => createPostCardHTML(post)).join('')
      : `
        <div class="empty-feed-card">
          <i data-lucide="sticky-note" class="empty-icon"></i>
          <h3>No posts yet</h3>
          <p>@${u.username} has not posted anything yet.</p>
        </div>
      `;

    DOM.renderView.innerHTML = `
      <div class="profile-card fade-in">
        <div class="profile-banner"></div>
        <div class="profile-info-wrapper">
          <div class="profile-header">
            <img src="${u.avatarUrl}" alt="${u.username}" class="avatar-xl">
            <div class="profile-actions">
              ${profileActionBtn}
            </div>
          </div>
          
          <div class="profile-names">
            <h2 class="profile-username">@${u.username}</h2>
          </div>

          <p class="profile-bio">${escapeHTML(u.bio) || '<span style="color:var(--text-muted); font-style:italic;">No biography provided.</span>'}</p>

          <div class="profile-stats">
            <div class="stat-item">
              <span class="stat-count">${u.postsCount}</span>
              <span class="stat-label">Posts</span>
            </div>
            <div class="stat-item">
              <span class="stat-count" id="profile-followers-count">${u.followersCount}</span>
              <span class="stat-label">Followers</span>
            </div>
            <div class="stat-item">
              <span class="stat-count" id="profile-following-count">${u.followingCount}</span>
              <span class="stat-label">Following</span>
            </div>
          </div>
        </div>
      </div>

      <div class="profile-posts-section">
        <h3 class="profile-posts-title">Posts by @${u.username}</h3>
        <div class="feed-list">${postsHtml}</div>
      </div>
    `;

    // Bind interaction buttons in profile view
    setupPostInteractionListeners();
    setupProfileButtonListeners();
  } catch (error) {
    console.error('Load Profile error:', error);
    DOM.renderView.innerHTML = `
      <div class="alert-error">Failed to load profile: ${error.message}</div>
    `;
  } finally {
    showLoading(false);
  }
}

function setupProfileButtonListeners() {
  // Follow/Unfollow Button
  const followBtn = document.getElementById('profile-follow-btn');
  if (followBtn) {
    followBtn.addEventListener('click', async () => {
      if (!STATE.token) {
        showModal(DOM.authModal, true);
        return;
      }
      const userId = followBtn.getAttribute('data-user-id');
      try {
        const data = await apiRequest(`/api/users/${userId}/follow`, { method: 'POST' });
        
        // Update class and stats
        if (data.isFollowing) {
          followBtn.className = 'btn btn-primary btn-follow following';
        } else {
          followBtn.className = 'btn btn-primary btn-follow follow-btn';
        }
        
        document.getElementById('profile-followers-count').textContent = data.followersCount;
        
        // Refresh follow suggestions since the follow list changed
        loadSuggestionsWidget();
      } catch (err) {
        console.error('Follow error:', err);
      }
    });
  }

  // Edit Profile modal toggle
  const editBtn = document.getElementById('profile-edit-btn');
  if (editBtn) {
    editBtn.addEventListener('click', () => {
      if (!STATE.user) return;
      DOM.profileBio.value = STATE.user.bio;
      DOM.profileEditAvatarPreview.src = STATE.user.avatarUrl;
      showModal(DOM.editProfileModal, true);
    });
  }
}

// ================= FORM SUBMISSION HANDLERS =================
async function handleLogin(e) {
  e.preventDefault();
  const usernameOrEmail = document.getElementById('login-username').value.trim();
  const password = document.getElementById('login-password').value;

  try {
    DOM.loginError.classList.add('hidden');
    const data = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ usernameOrEmail, password })
    });

    // Save token
    STATE.token = data.token;
    STATE.user = data.user;
    localStorage.setItem('jwt_token', data.token);

    // Reset Form
    DOM.loginForm.reset();
    showModal(DOM.authModal, false);

    // Bootstrap UI
    setupUIForAuthenticatedUser();
    navigateTo('feed-explore');
  } catch (error) {
    DOM.loginError.textContent = error.message;
    DOM.loginError.classList.remove('hidden');
  }
}

async function handleRegister(e) {
  e.preventDefault();
  const username = document.getElementById('register-username').value.trim();
  const email = document.getElementById('register-email').value.trim();
  const password = document.getElementById('register-password').value;

  try {
    DOM.registerError.classList.add('hidden');
    const data = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, email, password })
    });

    STATE.token = data.token;
    STATE.user = data.user;
    localStorage.setItem('jwt_token', data.token);

    DOM.registerForm.reset();
    showModal(DOM.authModal, false);

    setupUIForAuthenticatedUser();
    navigateTo('feed-explore');
  } catch (error) {
    DOM.registerError.textContent = error.message;
    DOM.registerError.classList.remove('hidden');
  }
}

async function handleCreatePost(e) {
  e.preventDefault();
  const content = DOM.postContent.value.trim();
  
  if (content === '') return;

  const formData = new FormData();
  formData.append('content', content);
  
  if (DOM.postImageInput.files.length > 0) {
    formData.append('image', DOM.postImageInput.files[0]);
  }

  try {
    DOM.createPostError.classList.add('hidden');
    
    // Note: Since we are uploading a file, let fetch handle the content-type boundary
    const headers = {};
    if (STATE.token) {
      headers['Authorization'] = `Bearer ${STATE.token}`;
    }

    const response = await fetch('/api/posts', {
      method: 'POST',
      headers,
      body: formData
    });
    
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Failed to create post.');
    }

    // Reset Form & Close
    DOM.createPostForm.reset();
    clearPostImagePreview();
    showModal(DOM.createPostModal, false);

    // Refresh active view
    navigateTo(STATE.activeView);
  } catch (error) {
    DOM.createPostError.textContent = error.message;
    DOM.createPostError.classList.remove('hidden');
  }
}

async function handleEditProfile(e) {
  e.preventDefault();
  const bio = DOM.profileBio.value.trim();
  
  const formData = new FormData();
  formData.append('bio', bio);
  
  if (DOM.profileAvatarInput.files.length > 0) {
    formData.append('avatar', DOM.profileAvatarInput.files[0]);
  }

  try {
    DOM.editProfileError.classList.add('hidden');
    
    const headers = {};
    if (STATE.token) {
      headers['Authorization'] = `Bearer ${STATE.token}`;
    }

    const response = await fetch('/api/users/profile', {
      method: 'PUT',
      headers,
      body: formData
    });
    
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Failed to update profile.');
    }

    // Update Local User Context
    STATE.user = data.user;
    DOM.sidebarUserAvatar.src = STATE.user.avatarUrl;

    showModal(DOM.editProfileModal, false);
    
    // Refresh profile view
    navigateTo(`profile-${STATE.user.username}`);
  } catch (error) {
    DOM.editProfileError.textContent = error.message;
    DOM.editProfileError.classList.remove('hidden');
  }
}

// ================= FILE ATTACHMENTS PREVIEWS =================
function handlePostImagePreview(e) {
  const file = e.target.files[0];
  if (file) {
    const reader = new FileReader();
    reader.onload = (event) => {
      DOM.postImagePreview.src = event.target.result;
      DOM.postImagePreviewBox.classList.remove('hidden');
    };
    reader.readAsDataURL(file);
  }
}

function clearPostImagePreview() {
  DOM.postImageInput.value = '';
  DOM.postImagePreview.src = '';
  DOM.postImagePreviewBox.classList.add('hidden');
}

function handleProfileAvatarPreview(e) {
  const file = e.target.files[0];
  if (file) {
    const reader = new FileReader();
    reader.onload = (event) => {
      DOM.profileEditAvatarPreview.src = event.target.result;
    };
    reader.readAsDataURL(file);
  }
}

// ================= SIDEBAR WIDGETS LOADER =================
async function loadSuggestionsWidget() {
  if (!STATE.token) {
    DOM.widgetSuggestionsList.innerHTML = `
      <div style="font-size:0.8rem; color:var(--text-muted);">
        Sign in to view recommendations.
      </div>
    `;
    return;
  }

  try {
    const data = await apiRequest('/api/users/suggestions');
    
    if (data.suggestions.length === 0) {
      DOM.widgetSuggestionsList.innerHTML = `
        <div style="font-size:0.85rem; color:var(--text-muted);">
          You're following everyone! ✨
        </div>
      `;
      return;
    }

    DOM.widgetSuggestionsList.innerHTML = data.suggestions.map(u => `
      <div class="suggestion-item">
        <div class="suggestion-user" onclick="navigateTo('profile-${u.username}')">
          <img src="${u.avatarUrl}" alt="${u.username}" class="avatar-sm">
          <div class="suggestion-info">
            <span class="suggestion-username">@${u.username}</span>
            <span class="suggestion-bio">${escapeHTML(u.bio) || 'New user'}</span>
          </div>
        </div>
        <button class="btn btn-secondary btn-follow follow-btn" data-user-id="${u.id}" onclick="handleInlineFollow(this, ${u.id})"></button>
      </div>
    `).join('');
    
    lucide.createIcons();
  } catch (err) {
    console.error('Suggestions error:', err);
    DOM.widgetSuggestionsList.innerHTML = '<div style="font-size:0.8rem; color:#ef4444;">Failed to load.</div>';
  }
}

// Exposed globally to handle widget follow clicks
window.handleInlineFollow = async (btnElement, userId) => {
  try {
    const data = await apiRequest(`/api/users/${userId}/follow`, { method: 'POST' });
    if (data.isFollowing) {
      btnElement.className = 'btn btn-secondary btn-follow following';
      // If we are currently on the profile page of this user, update that follow button and counter as well
      if (STATE.activeProfileUser && STATE.activeProfileUser.id === userId) {
        const mainFollowBtn = document.getElementById('profile-follow-btn');
        if (mainFollowBtn) mainFollowBtn.className = 'btn btn-primary btn-follow following';
        const followersCountSpan = document.getElementById('profile-followers-count');
        if (followersCountSpan) followersCountSpan.textContent = data.followersCount;
      }
    } else {
      btnElement.className = 'btn btn-secondary btn-follow follow-btn';
      if (STATE.activeProfileUser && STATE.activeProfileUser.id === userId) {
        const mainFollowBtn = document.getElementById('profile-follow-btn');
        if (mainFollowBtn) mainFollowBtn.className = 'btn btn-primary btn-follow follow-btn';
        const followersCountSpan = document.getElementById('profile-followers-count');
        if (followersCountSpan) followersCountSpan.textContent = data.followersCount;
      }
    }
    
    // Reload suggestions or refresh feeds if we follow someone
    if (STATE.activeView === 'feed-following') {
      navigateTo('feed-following');
    }
  } catch (err) {
    console.error('Inline follow failed:', err);
  }
};

// ================= AUTOCOMPLETE SEARCH RENDERING =================
function renderSearchResults(users) {
  if (users.length === 0) {
    DOM.searchResultsDropdown.innerHTML = '<div style="padding:0.75rem; font-size:0.85rem; color:var(--text-muted);">No users found.</div>';
    DOM.searchResultsDropdown.classList.remove('hidden');
    return;
  }

  DOM.searchResultsDropdown.innerHTML = users.map(u => `
    <div class="search-result-item" onclick="handleSearchResultClick('${u.username}')">
      <img src="${u.avatarUrl}" alt="${u.username}" class="avatar-sm">
      <div style="display:flex; flex-direction:column; overflow:hidden;">
        <span style="font-weight:600; font-size:0.9rem;">@${u.username}</span>
        <span style="font-size:0.75rem; color:var(--text-muted); white-space:nowrap; text-overflow:ellipsis; overflow:hidden;">${escapeHTML(u.bio) || ''}</span>
      </div>
    </div>
  `).join('');
  DOM.searchResultsDropdown.classList.remove('hidden');
}

window.handleSearchResultClick = (username) => {
  DOM.widgetSearchInput.value = '';
  DOM.searchResultsDropdown.classList.add('hidden');
  navigateTo(`profile-${username}`);
};

// ================= UTILITIES =================
function formatTime(dateString) {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now - date;
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHr = Math.floor(diffMin / 60);
  const diffDays = Math.floor(diffHr / 24);

  if (diffSec < 60) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${diffDays}d ago`;
}

function escapeHTML(str) {
  if (!str) return '';
  return str.replace(/[&<>'"]/g, 
    tag => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;'
    }[tag] || tag)
  );
}
