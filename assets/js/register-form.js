// Registration form handler for 02_register.html
// Connects all registration fields to API.register
(function(){
  document.addEventListener('DOMContentLoaded', function(){
    const form = document.getElementById('register-page-form');
    if(!form) return;
    form.addEventListener('submit', async function(e){
      e.preventDefault();
      const petName = document.getElementById('reg-pet-name').value.trim();
      const location = document.getElementById('reg-location').value.trim();
      const username = document.getElementById('reg-username').value.trim();
      const dob = document.getElementById('reg-dob').value;
      const email = document.getElementById('reg-email').value.trim();
      const password = document.getElementById('reg-password').value;
      const certificateInput = document.getElementById('reg-certificate');
      let certificate = null;
      if(certificateInput && certificateInput.files && certificateInput.files[0]){
        // For now, just store file name; backend can be extended for uploads
        certificate = certificateInput.files[0].name;
      }
      const terms = document.getElementById('reg-terms').checked;
      if(!terms){
        alert('You must agree to the Terms & Conditions.');
        return;
      }
      // Send all fields to backend
      try{
        const fields = {
          petName, location, username, dob, email, password, certificate
        };
        const result = await API.register(fields);
        if(result && result.token){
          API.setToken(result.token);
          API.setUser(result.user);
          window.location.href = '03_home.html';
        }
      }catch(err){
        alert('Registration failed: ' + (err.message || err));
      }
    });
  });
})();
