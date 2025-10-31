jQuery(document).ready(function ($) {
    // Reflect auth state into the new navbar user UI
    try{
        const token = window.API && window.API.token && window.API.token();
        const user = window.API && window.API.getUser && window.API.getUser();
        const action = document.querySelector('.page-header__action');
        if(action){
            const authButtons = action.querySelector('.auth-buttons');
            const authCompact = action.querySelector('.auth-compact');
            const navbarUser = action.querySelector('.navbar-user');
            const nameTarget = action.querySelector('#navbar-username');
            if(token && user){
                // Hide legacy login/signup, show new username box with name
                if(authButtons) authButtons.style.display = 'none';
                if(authCompact) authCompact.style.display = 'none';
                if(navbarUser) navbarUser.style.display = '';
                if(nameTarget) nameTarget.textContent = (user.name || user.email || 'User');
            } else {
                // Not logged in: show legacy login/signup, hide new username box
                if(authButtons) authButtons.style.display = '';
                if(authCompact) authCompact.style.display = '';
                if(navbarUser) navbarUser.style.display = 'none';
            }
        }
    }catch(e){}
    $('.js-select').niceSelect();
    // Build top navigation and remove sidebar
    try{
        const headerContent = document.querySelector('.page-header__content');
        if(headerContent && !document.querySelector('.top-menu')){
            const nav = document.createElement('nav');
            nav.className = 'top-menu';
                nav.innerHTML = `
                    <ul class="top-menu__list">
                        <li><a href="03_home.html">Home</a></li>
                        <li><a href="06_chats.html">Chats</a></li>
                        <li><a href="07_friends.html">Friends</a></li>
                        <li><a href="09_games-store.html">Store</a></li>
                        <li class="top-menu__dropdown">
                            <a href="11_market.html">Market</a>
                            <ul class="top-menu__submenu">
                                <li><a href="11_market.html">Pet</a></li>
                                <li><a href="pet-food.html">Pet Food</a></li>
                                <li><a href="pet-veterinary.html">Veterinary</a></li>
                                <li><a href="Pet-toys.html">Pet Toys</a></li>
                                <li><a href="Best-sellers.html">Best Sellers</a></li>
                            </ul>
                        </li>
                        <li><a href="13_community.html">Community</a></li>
                        <li><a href="#modal-report" data-uk-toggle>Report</a></li>
                        <li><a href="#modal-help" data-uk-toggle>Help</a></li>
                    </ul>`;
            // Insert before the action area so menu sits in the middle
            const action = headerContent.querySelector('.page-header__action');
            headerContent.insertBefore(nav, action || null);
        }
          // Remove sidebar from DOM and adjust main width
        document.querySelectorAll('.sidebar').forEach(s => s.remove());
        document.querySelectorAll('.page-main').forEach(m => {
            m.style.left = '0';
            m.style.width = '100%';
            m.style.paddingLeft = '45px';
        });
    }catch(e){}

    // Keep body scroll enabled
    $('body').removeClass('no-scroll');
    const mediaHeader = window.matchMedia('(max-width: 959px)');

    function handleHeader(e) {
        // Enable/disable mobile nav behavior (hamburger toggle)
        const btn = document.querySelector('.page-header__menu-btn .menu-btn');
        const nav = document.querySelector('.top-menu');
        if(!btn || !nav) return;
        // Ensure closed by default when switching breakpoints
        nav.classList.remove('is-open');
        btn.classList.remove('is-active');
    }

    // Mobile hamburger toggle for top navigation
    (function initMobileMenu(){
        const btn = document.querySelector('.page-header__menu-btn .menu-btn');
        const nav = document.querySelector('.top-menu');
        if(!btn || !nav) return;
        btn.addEventListener('click', function(ev){
            ev.stopPropagation();
            nav.classList.toggle('is-open');
            btn.classList.toggle('is-active');
        });
        // Close when clicking outside
        document.addEventListener('click', function(e){
            if(!nav.contains(e.target) && !btn.contains(e.target)){
                nav.classList.remove('is-open');
                btn.classList.remove('is-active');
            }
        });
    })();









    /////////////////////////////////////////////////////////////////
    // Preloader
    /////////////////////////////////////////////////////////////////

    var $preloader = $('#page-preloader'),
        $spinner = $preloader.find('.spinner-loader');
    $spinner.fadeOut();
    $preloader.delay(250).fadeOut('slow');



    mediaHeader.addListener(handleHeader);
    handleHeader(mediaHeader);
    const recommendSlider = new Swiper('.js-recommend .swiper', {
        slidesPerView: 1,
        spaceBetween: 40,
        loop: true,
        watchOverflow: true,
        observeParents: true,
        observeSlideChildren: true,
        observer: true,
        speed: 800,
        autoplay: {
            delay: 5000
        },
        navigation: {
            nextEl: '.js-recommend .swiper-button-next',
            prevEl: '.js-recommend .swiper-button-prev'
        },
        pagination: {
            el: '.js-recommend .swiper-pagination',
            type: 'bullets',
            // 'bullets', 'fraction', 'progressbar'
            clickable: true
        }
    });
    const trendingSlider = new Swiper('.js-trending .swiper', {
        slidesPerView: 1,
        spaceBetween: 40,
        loop: true,
        watchOverflow: true,
        observeParents: true,
        observeSlideChildren: true,
        observer: true,
        speed: 800,
        autoplay: {
            delay: 5000
        },
        navigation: {
            nextEl: '.js-trending .swiper-button-next',
            prevEl: '.js-trending .swiper-button-prev'
        },
        pagination: {
            el: '.js-trending .swiper-pagination',
            type: 'bullets',
            // 'bullets', 'fraction', 'progressbar'
            clickable: true
        }
    });
    const popularSlider = new Swiper('.js-popular .swiper', {
        slidesPerView: 1,
        spaceBetween: 25,
        loop: true,
        watchOverflow: true,
        observeParents: true,
        observeSlideChildren: true,
        observer: true,
        speed: 800,
        autoplay: {
            delay: 5000
        },
        navigation: {
            nextEl: '.js-popular .swiper-button-next',
            prevEl: '.js-popular .swiper-button-prev'
        },
        pagination: {
            el: '.js-popular .swiper-pagination',
            type: 'bullets',
            // 'bullets', 'fraction', 'progressbar'
            clickable: true
        },
        breakpoints: {
            575: {
                slidesPerView: 2,
                spaceBetween: 25
            },
            1199: {
                slidesPerView: 4,
                spaceBetween: 25
            },
            1599: {
                slidesPerView: 6,
                spaceBetween: 25
            }
        }
    });
    const gallerySmall = new Swiper('.js-gallery-small .swiper', {
        slidesPerView: 1,
        spaceBetween: 20,
        loop: true,
        watchOverflow: true,
        observeParents: true,
        observeSlideChildren: true,
        observer: true,
        speed: 800,
        pagination: {
            el: '.js-gallery-small .swiper-pagination',
            type: 'bullets',
            // 'bullets', 'fraction', 'progressbar'
            clickable: true
        },
        breakpoints: {
            575: {
                slidesPerView: 2,
                spaceBetween: 20
            },
            767: {
                slidesPerView: 3,
                spaceBetween: 20
            },
            1599: {
                slidesPerView: 4,
                spaceBetween: 20
            }
        }
    });
    const galleryBig = new Swiper('.js-gallery-big .swiper', {
        slidesPerView: 1,
        spaceBetween: 20,
        loop: true,
        watchOverflow: true,
        observeParents: true,
        observeSlideChildren: true,
        observer: true,
        speed: 800,
        thumbs: {
            swiper: gallerySmall
        }
    });
});
