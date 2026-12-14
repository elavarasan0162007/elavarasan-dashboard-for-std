// Demo authentication with OTP (no backend).
// Accounts live in localStorage. The OTP is generated in the browser and shown on screen,
// because a web page alone cannot send email/SMS. See sendOtp() to plug in a real service.
const USERS_KEY = 'sp_users', SESSION_KEY = 'sp_session';
const DEMO_SHOW_OTP = true;        // set to false once a real server sends the OTP
const OTP_TTL = 5 * 60 * 1000;     // OTP valid for 5 minutes
const MAX_TRIES = 3;               // wrong attempts allowed per OTP
const RESEND_SEC = 30;             // wait before asking for a new OTP

const $ = id => document.getElementById(id);
const getUsers = () => JSON.parse(localStorage.getItem(USERS_KEY) || '[]');
const encode = s => btoa(unescape(encodeURIComponent(s)));
const maskEmail = e => e.replace(/^(.).*(@.*)$/, (_, a, d) => a + '*****' + d);

if (localStorage.getItem(SESSION_KEY)) location.href = 'dashboard.html';

const form = $('loginForm') || $('registerForm');
const mode = $('loginForm') ? 'login' : 'register';
let ctx = null;      // { user } waiting for OTP verification
let otp = null;      // { code, exp, tries }
let timer = null, resendAt = 0;

// ---------- Build the OTP step ----------
const step2 = document.createElement('div');
step2.id = 'step2'; step2.hidden = true;
step2.innerHTML = `
  <label for="otpIn">Enter the 6-digit OTP</label>
  <input id="otpIn" class="otp-input" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="••••••">
  <div class="demo" id="demo" hidden>Demo mode: no email is sent. Your OTP is <b id="demoOtp"></b></div>
  <div class="msg" id="msg2" role="alert"></div>
  <button class="btn" type="submit">Verify and continue</button>
  <p class="timer" id="timer"></p>
  <div class="otp-links">
    <button type="button" class="link-btn" id="resend">Resend OTP</button>
    <button type="button" class="link-btn" id="back">Go back</button>
  </div>`;
form.appendChild(step2);

function showMsg(t) {
  const m = step2.hidden ? $('msg') : $('msg2');
  m.textContent = t; m.classList.add('show');
}
function clearMsg() { $('msg').classList.remove('show'); $('msg2').classList.remove('show'); }

// ---------- OTP logic ----------
function genOtp() { const a = new Uint32Array(1); crypto.getRandomValues(a); return String(a[0] % 1000000).padStart(6, '0'); }

function sendOtp() {
  otp = { code: genOtp(), exp: Date.now() + OTP_TTL, tries: 0 };
  resendAt = Date.now() + RESEND_SEC * 1000;
  // REAL APP: call your server here, e.g.
  //   fetch('/api/send-otp', { method: 'POST', body: JSON.stringify({ email: ctx.user.email }) })
  // and let the server generate, store and verify the code. Never keep the code in the browser.
  $('demo').hidden = !DEMO_SHOW_OTP;
  $('demoOtp').textContent = otp.code;
  $('otpIn').value = '';
  tick(); clearInterval(timer); timer = setInterval(tick, 500);
}

function tick() {
  const left = Math.max(0, otp.exp - Date.now()), rs = Math.max(0, Math.ceil((resendAt - Date.now()) / 1000));
  $('timer').textContent = left ? `Code expires in ${Math.floor(left / 60000)}:${String(Math.floor(left / 1000) % 60).padStart(2, '0')}` : 'This code has expired. Request a new one.';
  $('resend').disabled = rs > 0;
  $('resend').textContent = rs > 0 ? `Resend OTP in ${rs}s` : 'Resend OTP';
}

function goStep2(user) {
  ctx = { user };
  step2.hidden = false; $('step1').hidden = true; clearMsg();
  $('title').textContent = 'Verify it\u2019s you';
  $('sub').textContent = `We sent a 6-digit code to ${maskEmail(user.email)}.`;
  sendOtp(); $('otpIn').focus();
}
function goStep1() {
  clearInterval(timer); otp = null; ctx = null;
  step2.hidden = true; $('step1').hidden = false; clearMsg();
  $('title').textContent = mode === 'login' ? 'Student login' : 'Register';
  $('sub').textContent = mode === 'login' ? 'Use your roll number and password.' : 'Fill in your details below.';
}

function verifyOtp() {
  const v = $('otpIn').value.trim();
  if (!otp) return showMsg('Request a new OTP first.');
  if (!/^\d{6}$/.test(v)) return showMsg('Enter all 6 digits.');
  if (Date.now() > otp.exp) return showMsg('This OTP has expired. Tap Resend OTP.');
  if (otp.tries >= MAX_TRIES) return showMsg('Too many wrong attempts. Tap Resend OTP.');
  if (v !== otp.code) {
    otp.tries++;
    const left = MAX_TRIES - otp.tries;
    return showMsg(left > 0 ? `Wrong OTP. ${left} attempt${left > 1 ? 's' : ''} left.` : 'Too many wrong attempts. Tap Resend OTP.');
  }
  // Success
  clearInterval(timer);
  const u = ctx.user;
  if (mode === 'register') {
    const users = getUsers(); users.push(u);
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  }
  localStorage.setItem(SESSION_KEY, JSON.stringify({ name: u.name, roll: u.roll, cls: u.cls, email: u.email }));
  location.href = 'dashboard.html';
}

// ---------- Step 1 checks ----------
function checkLogin() {
  const roll = $('roll').value.trim().toLowerCase(), pass = $('pass').value;
  if (!roll || !pass) return showMsg('Enter your roll number and password.');
  const u = getUsers().find(x => x.roll.toLowerCase() === roll);
  if (!u) return showMsg('No account found for this roll number. Register first.');
  if (u.pass !== encode(pass)) return showMsg('Wrong password. Try again.');
  goStep2(u);
}
function checkRegister() {
  const u = { name: $('name').value.trim(), roll: $('roll').value.trim(), cls: $('cls').value,
              email: $('email').value.trim(), pass: $('pass').value };
  if (!u.name || !u.roll || !u.email || !u.pass) return showMsg('Fill in every field.');
  if (!/^\S+@\S+\.\S+$/.test(u.email)) return showMsg('Enter a valid email address.');
  if (u.pass.length < 6) return showMsg('Password must be at least 6 characters.');
  if (u.pass !== $('pass2').value) return showMsg('Passwords do not match.');
  if (getUsers().some(x => x.roll.toLowerCase() === u.roll.toLowerCase())) return showMsg('This roll number is already registered.');
  u.pass = encode(u.pass);
  goStep2(u);   // account is created only after the OTP is verified
}

// ---------- Events ----------
form.addEventListener('submit', e => {
  e.preventDefault(); clearMsg();
  if (!step2.hidden) return verifyOtp();
  mode === 'login' ? checkLogin() : checkRegister();
});
$('otpIn').addEventListener('input', e => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 6); });
$('resend').addEventListener('click', () => { clearMsg(); sendOtp(); $('otpIn').focus(); });
$('back').addEventListener('click', goStep1);
