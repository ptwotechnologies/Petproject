// Browser-safe encryption/decryption using Web Crypto API (AES-GCM)
// Exposes window.encryptMessage(text, keyString) and window.decryptMessage(cipherText, keyString)
// KeyString should be a shared secret between two users (e.g., sorted user IDs joined by ':')

(function(){
  async function deriveKey(keyString){
    // Hash the keyString to 32 bytes
    const enc = new TextEncoder();
    const data = enc.encode(keyString);
    const hash = await crypto.subtle.digest('SHA-256', data);
    return crypto.subtle.importKey(
      'raw',
      hash,
      { name: 'AES-GCM' },
      false,
      ['encrypt','decrypt']
    );
  }

  function bufToBase64(buf){
    const bytes = new Uint8Array(buf);
    let str = '';
    for(let i=0;i<bytes.length;i++){ str += String.fromCharCode(bytes[i]); }
    return btoa(str);
  }
  function base64ToBuf(b64){
    const str = atob(b64);
    const buf = new Uint8Array(str.length);
    for(let i=0;i<str.length;i++){ buf[i] = str.charCodeAt(i); }
    return buf.buffer;
  }
  function ivToHex(iv){ return Array.from(iv).map(b=>('0'+b.toString(16)).slice(-2)).join(''); }
  function hexToIv(hex){ const arr = new Uint8Array(hex.length/2); for(let i=0;i<arr.length;i++){ arr[i] = parseInt(hex.substr(i*2,2),16); } return arr; }

  async function encryptMessage(text, keyString){
    const key = await deriveKey(keyString);
    const enc = new TextEncoder();
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name:'AES-GCM', iv }, key, enc.encode(text));
    // Return ivHex:cipherBase64
    return ivToHex(iv) + ':' + bufToBase64(ct);
  }

  async function decryptMessage(cipherText, keyString){
    try{
      const [ivHex, ciph] = String(cipherText).split(':');
      const iv = hexToIv(ivHex);
      const key = await deriveKey(keyString);
      const pt = await crypto.subtle.decrypt({ name:'AES-GCM', iv }, key, base64ToBuf(ciph));
      return new TextDecoder().decode(pt);
    }catch(e){
      return '';
    }
  }

  window.encryptMessage = encryptMessage;
  window.decryptMessage = decryptMessage;
})();
