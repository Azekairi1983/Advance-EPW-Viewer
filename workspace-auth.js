    // Firebase configuration for klimakoiq.com
    const firebaseConfig = {
      apiKey: "AIzaSyDCPLODfmk0K9N3pLp9p2fb7humG2smuGY",
      authDomain: "klimakoiq.firebaseapp.com",
      projectId: "klimakoiq",
      storageBucket: "klimakoiq.firebasestorage.app",
      messagingSenderId: "752191906651",
      appId: "1:752191906651:web:b9c8f74fcdb5da5f73f07e",
      measurementId: "G-Y5CDVM876W"
    };

    // Initialize Firebase
    let currentUser = null;
    let kqAuthResolved = false, kqWorkspaceReady = false;
    function finishKqStartup() {
      if (!kqAuthResolved || !kqWorkspaceReady) return;
      document.documentElement.classList.remove('kq-booting');
      const splash=document.getElementById('kq-startup');if(splash)splash.hidden=true;
      if(currentUser)setTimeout(()=>{if(document.getElementById('weather-atlas')?.classList.contains('active'))window.KQAtlas?.open();},0);
    }
    window.addEventListener('DOMContentLoaded',()=>{kqWorkspaceReady=true;finishKqStartup();setTimeout(()=>{if(!kqAuthResolved){showAuthOverlay();const msg=document.getElementById('authMessage');if(msg)msg.textContent='Unable to verify your session. Check your internet connection and try signing in.';}},15000);});
    
    // Define authentication functions first
    function showMainApp() {
      kqAuthResolved=true;
      const authOverlay = document.getElementById('authOverlay');
      const mainApp = document.getElementById('mainApp');
      
      if (authOverlay) {
        authOverlay.classList.add('hidden');
        authOverlay.style.display = 'none';
      }
      
      if (mainApp) {
        mainApp.style.display = 'block';
        mainApp.style.visibility = 'visible';
      }
      
      if (currentUser) {
        const userWelcome = document.getElementById('userWelcome');
        if (userWelcome) {
          userWelcome.textContent = `Welcome, ${currentUser.email}!`;
        }
      }
      finishKqStartup();
    }

    function showAuthOverlay() {
      window.kqReleaseSession?.();
      kqAuthResolved=true;
      const authOverlay = document.getElementById('authOverlay');
      const mainApp = document.getElementById('mainApp');
      
      console.log('showAuthOverlay called');
      
      if (authOverlay) {
        authOverlay.classList.remove('hidden');
        authOverlay.style.display = 'flex';
        console.log('Auth overlay shown');
      }
      
      if (mainApp) {
        mainApp.style.display = 'none';
        mainApp.style.visibility = 'hidden';
        console.log('Main app hidden');
      }
      finishKqStartup();
    }
    
    // Skip forcing auth overlay since users come from login page
    // setTimeout(() => {
    //   console.log('Forcing auth overlay display');
    //   showAuthOverlay();
    // }, 100);
    
    // Wait for Firebase SDK to load before initializing
    let authInitAttempts = 0;
    function initializeFirebase() {
      try {
        // Check if Firebase SDK is loaded
        if (typeof firebase === 'undefined') {
          console.error('Firebase SDK not loaded');
          if (++authInitAttempts < 20) setTimeout(initializeFirebase, 500);
          else { showAuthOverlay(); const msg=document.getElementById('authMessage'); if(msg)msg.textContent='Authentication service could not load. Check your connection or browser content blocker, then reload.'; }

          return;
        }
        
        console.log('Firebase SDK loaded, initializing...');
        if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
        
        // Ensure Firebase Auth is properly set
        window.firebaseAuth = firebase.auth();
        
        // Double-check initialization
        if (!window.firebaseAuth) {
          console.error('Failed to initialize Firebase Auth');
          throw new Error('Firebase Auth initialization failed');
        }
        
        console.log('Firebase Auth initialized:', !!window.firebaseAuth);
        
        // Fix Firebase auth function binding
        window.createUserWithEmailAndPassword = function(auth, email, password) {
          return firebase.auth().createUserWithEmailAndPassword(email, password);
        };
        window.signInWithEmailAndPassword = function(auth, email, password) {
          return firebase.auth().signInWithEmailAndPassword(email, password);
        };
        window.signOut = function(auth) {
          return firebase.auth().signOut();
        };

        // Authentication state listener
        firebase.auth().onAuthStateChanged(function(user) {
          currentUser = user;
          void window.KQUsage?.auth(user);
          if (user) {
            console.log('User authenticated:', user.email);
            showMainApp();
          } else {
            console.log('User not authenticated');
            showAuthOverlay();
          }
        }, function(error) { showAuthOverlay(); const msg=document.getElementById('authMessage'); if(msg)msg.textContent='Authentication service error: '+error.message; });
        
        console.log('Firebase initialized successfully');
      } catch (error) {
        console.error('Firebase initialization error:', error);
        showAuthOverlay(); const msg=document.getElementById('authMessage'); if(msg)msg.textContent='Authentication initialization failed: '+error.message;
      }
    }
    
    // Initialize Firebase when DOM is loaded
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initializeFirebase);
    } else {
      initializeFirebase();
    }
