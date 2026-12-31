/* Chat bubble for thelocalcabinetry.com. One same-origin file: no third party, no cookie, no account.
 *
 *   <script src="/chat.js" defer data-label="Chat with us"></script>
 *   data-only="chat": the button and the chat only, no bar, popup or contact band (checkout, booking and points pages, served by the ops app).
 *
 * It replaces the old floating contact link script. The corner button looks and sits the same (bottom right, dark navy pill,
 * chat-bubble icon) but opens a panel. Lines go to OUR server (same origin, /design/api/visit/*) and land with the team; the
 * replies come back into the panel (pushed over GET visit/stream since 2026-11-14; polling only when the stream is off or fails). No link from the panel to the design page (/design): they are different things (owner 2026-10-21).
 *
 * EMAIL STEP (owner 2026-10-20, mandatory): right after the AI-or-person choice, one small step asks for the visitor's email (field, one-line privacy note, Start chat). The server
 * config switches it (email_gate first, the default | after_chip | off = the kill switch, or the older email_required). The address stays in this browser (localStorage, optional) and is
 * sent ONCE, with the first message of a conversation; a returning visitor (stored email or an existing conversation) skips the step. Someone who types it and closes the chat sends us
 * nothing. A conversation the server says has no email yet (need_email: true, e.g. begun before the step) gets the same ask as a card in the thread (POST visit/email).
 * A 'seen' ping (POST visit/seen) tells the server which of our lines were really on screen, so the one reminder mail goes only for an unseen reply.
 * Sends NOTHING until the visitor presses Send on a first message: no request on page load, none when the panel opens
 * (the old conversation, if the browser kept one, is only re-read). The server mints the conversation id on the first message;
 * it is kept in this browser's localStorage under lco_visit_v1 and sent in the x-lco-visit header (never in a URL).
 * Text only: every string from the server is put in with textContent, never as HTML.
 * CSP (meta tag): script-src 'self', connect-src 'self', style-src allows the one inline <style> this file adds. No change needed.
 *
 * ONE BUTTON (owner 2026-10-21, T-261020-5): one floating "Chat with us" button and nothing else in the corner (the round WhatsApp bubble is gone; WhatsApp is
 * inside the chat). First screen: "AI assistant: design and quotation, 5% off your order" or "Talk to a person". The person path offers two ways:
 * Email us (owner 2026-10-21: the /contact form, pre-filled from sessionStorage with what was typed, never with an email or phone, never via the URL), and WhatsApp (our /design/api/wa, which redirects to wa.me; no phone number or call option anywhere, owner 2026-10-27 / 2026-10-28). Neither sends anything from here.
 * CHOICE FIRST (owner 2026-10-20): the panel opens with two tap-first choices at the top, the AI assistant or "Talk to a person". The choice
 * rides on the first message as `route`; later a small link switches it (POST visit/mode {mode: ai|human}) and the server stores it on the thread
 * (buyer_threads.human_mode): a human-mode thread gets no AI reply, one honest ack line from the server, and the WhatsApp button stays the instant alternative.
 * Honest wording: the AI side always says it is an AI assistant; the header never shows the AI as a person. The first bubble is a LOCAL greeting
 * (never sent, never stored on the server); every later line and every reply comes from the desk. While no reply has come a 'typing' indicator shows for at most 60 s.
 * If the server answers "closed" (kill switch), is unreachable, or an older server does not know the path, the panel says so and
 * points to the design tool. A WhatsApp link (header icon + the person path) only opens WhatsApp on the owner's phone: it sends nothing.
 * LOOK (owner 2026-10-21, T-261021-5): the AI Elements chat layout (as vendored for the design page in the ops repo, lib/design-site/vendor) redrawn in this plain
 * file: brand-kit mark (no letter avatar), an "AI-powered design" label, bubbles, suggestion chips, shimmer typing line, jump-to-latest button and one rounded
 * composer box. No in-chat "Talk to a person" in AI mode (the choice is the first screen). Every target is 48 px or more with 8 px gaps; inputs are 16 px
 * (no iOS focus zoom); touch-action: manipulation on the page and the chat; on phones the panel follows visualViewport so the composer stays above the keyboard.
 * PHONES (owner 2026-11-18): the panel's size comes from visualViewport through CSS variables (once a frame), the page behind the panel, the site menu and the popup is locked
 * (body position:fixed, the place restored on close), a finger never gets a keyboard it did not ask for, and the newest line stays in view whatever shrinks the log.
 * Every email field (chat, popup, band, the site's lead forms) has the phone email keyboard; a send shows it is busy at once and cannot fire twice; messages sit in reserved space.
 * One email per visitor: lco_email_v1, shown under the chat header with Edit (scripts/test-chat-mobile.mjs).
 */
(function () {
  'use strict'
  if (window.__lcoChat) return
  window.__lcoChat = true
  var s = document.currentScript
  var label = ((s && s.dataset && s.dataset.label) || 'Chat with us').trim().slice(0, 40)
  // the brand-kit mark (gold TLC on navy, made for a round crop): the avatar on our lines and in the header, never a letter
  var MARK = '/brand-kit-a5649501d5a1feec/logos/tlc-avatar-navy-192.webp'
  var CONTACT = '/contact/', PREFILL_KEY = 'lco_contact_prefill_v1'
  // WhatsApp (owner 2026-10-28: no phone number on, or indexable from, any page or script): the button points at our own server, which answers
  // with the wa.me link (302; the number and the greeting live in the ops repo, lib/public-contact.ts; GET only, rate-limited, noindex; robots.txt
  // disallows /design/api/). The digits are never in this file.
  var WA_URL = '/design/api/wa'
  var WA_PATH = 'M3 21l1.6-5A8.5 8.5 0 1 1 8 19.4zM9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.5-2-1-1 .8c-1-.4-2-1.4-2.4-2.4l.8-1-1-2z'
  var API = '/design/api/visit/'
  // the few words the page itself writes, in the visitor's language (English or Chinese); every reply text comes from the server
  var ZH = /^zh/i.test(String((navigator.languages && navigator.languages[0]) || navigator.language || ''))
  var T = ZH ? { seen: '已读', typing: '正在输入', typingUs: 'The Local Cabinetry 正在输入', unread: '有新消息' }
             : { seen: 'Seen', typing: 'is typing', typingUs: 'The Local Cabinetry is typing', unread: 'new message' }
  var CATALOG = '/catalog/The-Local-Cabinetry-Catalog.pdf'
  var CAT_KEY = 'lco_welcome_v1'   // set once the welcome card was shown: it never comes back for this browser (was lco_catalog_pop_v1, the catalog-only popup; owner 2026-10-24 T-261024-23)
  var BF_KEY = 'lco_ann_bf26_v1'   // the Black Friday 2026 bar was closed (its own key, so closing it does not hide the membership bar when that returns)
  var FS_KEY = 'lco_ann_fs26_v1'   // the Free shipping bar was closed (its own key: closing it hides neither the Black Friday nor the membership bar)
  var ANN_KEY = 'lco_ann_v2'      // the top bar was closed (a new announcement = a new key: v2 = the free-month offer, 2026-10-25, so a visitor who closed v1 still sees it)
  var MEMBER_GAP_DAYS = 15
  var KEY = 'lco_visit_v1'
  var MAX_TEXT = 1200, MAX_PHOTO = 5 * 1024 * 1024, OLD_ACCEPT = 'image/jpeg,image/png,image/webp,image/heic'
  var upAccept = OLD_ACCEPT, upMax = MAX_PHOTO

  var state = { id: null, last: 0, open: false, busy: false, timer: 0, idleSince: Date.now(), seen: {}, files: [], closed: false, lastFrom: '', typing: null, typingTimer: 0, emailAsked: false, emailTimer: 0, sentOnce: false, day: '', owedSince: 0, ackSeen: false, still: null, chipsEl: null, route: '', mode: '', humanTyping: false, email: '', emailMode: 'first', maxUs: 0, seenSent: 0, needEmail: false, emailCard: null }
  var auto = { armed: false, probe: false, upto: 0, wait: false }, LISTEN_MS = 30 * 60000
  function listening() { return (state.open && !document.hidden) || !!state.owedSince || (!document.hidden && Date.now() - (state.lastAt || 0) < LISTEN_MS) }
  try { var saved = localStorage.getItem(KEY); if (saved && /^[0-9a-f]{32}$/.test(saved)) state.id = saved } catch (e) { /* storage blocked: memory only */ }
  auto.armed = !state.id
  // The visitor's email: asked before the first message, kept only in this browser (localStorage, try/catch: it works without it) and sent ONCE,
  // with the first message of a conversation. Someone who types it and closes the chat sends us nothing.
  var EMAIL_LS = 'lco_email_v1'
  var ASK_EMAIL = 'Your email, so we can send your design and reply if you step away'
  var EMAIL_NOTE = 'We only use it for your project. No spam.'
  // the same rule as the server (ops lib/web-reminder.ts cleanEmail), on the lower-cased address: what passes here is never refused there
  function validEmail(v) {
    return typeof v === 'string' && v.length <= 254 && /^[^\s@<>,;:"()\[\]\\]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(v.toLowerCase())
  }
  function visitorTz() { try { var z = Intl.DateTimeFormat().resolvedOptions().timeZone; return typeof z === 'string' && /^[A-Za-z_]+(\/[A-Za-z0-9_+-]+){0,2}$|^UTC$/.test(z) ? z : '' } catch (e) { return '' } }
  function loadEmail() { try { var v = (localStorage.getItem(EMAIL_LS) || '').trim().toLowerCase(); return validEmail(v) ? v : '' } catch (e) { return '' } }
  function storeEmail(v) { try { if (v) localStorage.setItem(EMAIL_LS, v); else localStorage.removeItem(EMAIL_LS) } catch (e) { /* memory only */ } }
  state.email = loadEmail()
  // ONE EMAIL PER VISITOR (owner 2026-11-18: he typed a wrong address in the popup, then "corrected" it in the chat's thread card and found it made no sense). The chat, the
  // Black Friday popup, the contact band and the site's own lead forms read and write the same lco_email_v1: a form that was sent stores its address, the chat shows it in
  // one line under the header ("we'll remind you at … · Edit"), and Edit saves it here, in every email field on the page and, for a running chat, on the server (POST visit/email
  // with replace: true). The phone keyboard for every email field: type=email, inputmode=email, autocomplete=email, no capitals, no autocorrect, Enter = send.
  function emailAttrs(i) {
    i.type = 'email'; i.autocomplete = 'email'; i.spellcheck = false
    i.setAttribute('inputmode', 'email'); i.setAttribute('autocapitalize', 'off'); i.setAttribute('autocorrect', 'off'); i.setAttribute('enterkeyhint', 'send')
    if (!(i.maxLength > 0)) i.maxLength = 254
  }
  function syncEmailFields(v) {
    Array.prototype.forEach.call(document.querySelectorAll('.lcobf input[name=email], .lcoband input[name=email], form[data-lead] input[type=email]'), function (i) { if (document.activeElement !== i) i.value = v })
  }
  function setEmail(v) { state.email = v; storeEmail(v); syncEmailFields(v); if (typeof paintMail === 'function') paintMail() }
  // a form outside the chat was sent with an address: it is the visitor's address now, and a running chat gets it too (the thread's reminder goes there)
  function shareEmail(v) {
    v = String(v || '').trim().toLowerCase()
    if (!validEmail(v) || v === state.email) return
    setEmail(v)
    if (state.id) fetch(API + 'email', { method: 'POST', headers: headers({ 'content-type': 'application/json' }), body: JSON.stringify({ email: v, replace: true }), cache: 'no-store' }).catch(function () { /* the next save tries again */ })
  }
  // a pressed button shows it is working at once (spinner, aria-busy) and cannot be pressed again until the answer is in
  function busy(b, on) { b.disabled = !!on; b.classList.toggle('lco-busy', !!on); if (on) b.setAttribute('aria-busy', 'true'); else b.removeAttribute('aria-busy') }
  // a focused field stays above the phone keyboard: once the keyboard is up (visualViewport resize, or ~350 ms), a field outside the visible part is scrolled to the middle
  function keepInView(i) {
    i.addEventListener('focus', function () {
      var v = window.visualViewport, t = 0
      function look() {
        if (document.activeElement !== i) return off()
        var r = i.getBoundingClientRect(), top = v ? v.offsetTop : 0, h = v ? v.height : window.innerHeight
        if (r.bottom > top + h - 12 || r.top < top + 8) { try { i.scrollIntoView({ block: 'center' }) } catch (e) { /* ignore */ } }
      }
      function soon() { requestAnimationFrame(look) }
      function off() { clearTimeout(t); if (v) v.removeEventListener('resize', soon); i.removeEventListener('blur', off) }
      if (v) v.addEventListener('resize', soon)
      i.addEventListener('blur', off)
      t = setTimeout(soon, 350)
    })
  }
  // The visitor's route choice (AI assistant or a person), remembered for this browser session only.
  var ROUTE_KEY = 'lco_route_v1'
  try { var rr = sessionStorage.getItem(ROUTE_KEY); if (rr === 'ai' || rr === 'human') state.route = rr } catch (e) { /* memory only */ }
  function setRoute(r) { state.route = r; try { sessionStorage.setItem(ROUTE_KEY, r) } catch (e) { /* memory only */ } syncRouteFields() }
  // the contact forms post the choice as reply_with = ai | person (ops: Reply with line + human mode); the chat's own route stays ai | human
  function syncRouteFields() { try { Array.prototype.forEach.call(document.querySelectorAll('input[name=reply_with][type=radio]'), function (i) { i.checked = i.value === (state.route === 'human' ? 'person' : state.route) }) } catch (e) { /* ignore */ } }
  function humanMode() { return state.mode === 'human' || (state.mode !== 'ai' && state.route === 'human') }
  function remember() { try { if (state.id) localStorage.setItem(KEY, state.id); else localStorage.removeItem(KEY) } catch (e) { /* ignore */ } }

  function el(tag, cls, text) {
    var n = document.createElement(tag)
    if (cls) n.className = cls
    if (text != null) n.textContent = text
    return n
  }
  var faceN = 0
  function selene(cls) {
    var i = el(cls ? 'span' : 'i', 'sface' + (cls ? ' ' + cls : '')), cp = 'sfc' + (++faceN), xmas = new Date().getMonth() === 11; i.setAttribute('aria-hidden', 'true')
    i.innerHTML = '<svg viewBox="26 -36 188 218"><defs><clipPath id="' + cp + '"><circle cx="120" cy="92" r="88"/></clipPath></defs><circle cx="120" cy="92" r="88" fill="#c8f53c"/><g clip-path="url(#' + cp + ')"><path d="M10 244C16 204 52 192 98 182L120 206 142 182C188 192 224 204 230 244Z" fill="#14263a"/><path d="M103 174Q120 192 137 174L146 184 140 244H100L94 184Z" fill="#fff"/><path d="M97 180L80 194 98 244H116ZM143 180L160 194 142 244H124Z" fill="#20405f"/><path d="M178 212a9 9 0 1 0 9 12a10.500 10.500 0 0 1-9-12Z" fill="#c8f53c"/></g><g class="sface-h"><ellipse cx="120" cy="25" rx="26" ry="21" fill="#6a3a24"/><path d="M102 22C108 12 128 10 137 20M106 32C114 24 126 24 134 31" fill="none" stroke="#532b1a" stroke-width="2" stroke-linecap="round"/><path d="M73 116C64 68 84 37 120 37S176 68 167 116Z" fill="#6a3a24"/><path d="M104 41q16 7 32 0" fill="none" stroke="#532b1a" stroke-width="3" stroke-linecap="round"/><path d="M105 140h30v38q-15 15-30 0Z" fill="#dda07c"/><path d="M105 150q15 16 30 0v8q-15 14-30 0Z" fill="#cc8c68" opacity=".55"/><ellipse cx="76" cy="119" rx="6" ry="10" fill="#e9b390"/><ellipse cx="164" cy="119" rx="6" ry="10" fill="#e9b390"/><circle cx="75" cy="132" r="3" fill="#fff"/><circle cx="165" cy="132" r="3" fill="#fff"/><path d="M78 100C78 70 97 57 120 57S162 70 162 100C162 122 158 134 148 146C140 156 130 162 120 162S100 156 92 146C82 134 78 122 78 100Z" fill="#f3c5a3"/><path d="M73 116C64 68 84 37 120 37S176 68 167 116C164 98 156 84 144 75C139 71 136 68 133 63C123 80 98 86 86 95C80 100 76 107 73 116Z" fill="#6a3a24"/><path d="M133 63C129 57 125 50 124 44" fill="none" stroke="#532b1a" stroke-width="2" stroke-linecap="round"/><path d="M84 84C92 74 106 72 118 66" fill="none" stroke="#8a5237" stroke-width="2.400" stroke-linecap="round"/><ellipse cx="91" cy="135" rx="8" ry="5" fill="#ec9f82" opacity=".35"/><ellipse cx="149" cy="135" rx="8" ry="5" fill="#ec9f82" opacity=".35"/><path class="brow l" d="M89 98Q99 92 110 96" fill="none" stroke="#532b1a" stroke-width="3.200" stroke-linecap="round"/><path class="brow r" d="M130 96Q141 92 151 98" fill="none" stroke="#532b1a" stroke-width="3.200" stroke-linecap="round"/><g class="lid"><path d="M90.5 115q9.500-11 19 0q-9.500 9-19 0Z" fill="#fff"/><g class="eyes"><circle cx="100" cy="114.500" r="5" fill="#3f7a5c"/><circle cx="100" cy="114.500" r="2.500" fill="#14201c"/><circle cx="101.8" cy="112.600" r="1.400" fill="#fff"/></g><path d="M90 114.500q10-11.500 20 0" fill="none" stroke="#3a1c12" stroke-width="2.200" stroke-linecap="round"/></g><g class="lid"><path d="M130.5 115q9.500-11 19 0q-9.500 9-19 0Z" fill="#fff"/><g class="eyes"><circle cx="140" cy="114.500" r="5" fill="#3f7a5c"/><circle cx="140" cy="114.500" r="2.500" fill="#14201c"/><circle cx="141.8" cy="112.600" r="1.400" fill="#fff"/></g><path d="M130 114.500q10-11.500 20 0" fill="none" stroke="#3a1c12" stroke-width="2.200" stroke-linecap="round"/></g><g fill="none" stroke="#14263a" stroke-width="3"><rect x="83" y="102" width="34" height="25" rx="9"/><rect x="123" y="102" width="34" height="25" rx="9"/><path d="M117 111q3-2.500 6 0M83 109l-7 1M157 109l7 1"/></g><path d="M121 123q3 8 2 11q-3 2.500-6 1" fill="none" stroke="#cc8c68" stroke-width="2.200" stroke-linecap="round"/><g class="smile"><path d="M106 143Q120 148 134 143Q131 155 120 155Q109 155 106 143Z" fill="#fff" stroke="#b8504a" stroke-width="2.400" stroke-linejoin="round"/></g><g class="open"><path d="M108 142Q120 146 132 142Q132 159 120 159Q108 159 108 142Z" fill="#84262a"/><path d="M110 143Q120 147 130 143L129 147Q120 151 111 147Z" fill="#fff"/></g><path class="extra grin" d="M103 141Q120 147 137 141Q134 158 120 158Q106 158 103 141Z" fill="#fff" stroke="#b8504a" stroke-width="2.600" stroke-linejoin="round"/>' + (xmas ? '<g class="xmas"><path d="M89 48C84 26 72 14 58 2M80 24L58 27M69 11L73-10M151 48C156 26 168 14 182 2M160 24L182 27M171 11L167-10" fill="none" stroke="#8a5a34" stroke-width="7" stroke-linecap="round"/><ellipse cx="66" cy="55" rx="17" ry="9" transform="rotate(22 66 55)" fill="#8a5a34"/><ellipse cx="66" cy="55" rx="10" ry="5" transform="rotate(22 66 55)" fill="#e9b79a"/><ellipse cx="174" cy="55" rx="17" ry="9" transform="rotate(-22 174 55)" fill="#8a5a34"/><ellipse cx="174" cy="55" rx="10" ry="5" transform="rotate(-22 174 55)" fill="#e9b79a"/><path d="M79 66Q120 32 161 66" fill="none" stroke="#d0312d" stroke-width="7" stroke-linecap="round"/><circle cx="120" cy="49" r="7" fill="#f3c33c"/></g>' : '') + '</g><g class="extra dots" fill="#14263a"><circle cx="186" cy="76" r="5"/><circle cx="197" cy="91" r="5"/><circle cx="201" cy="109" r="5"/></g><g class="extra spark" fill="#fff" stroke="#14263a" stroke-width="2"><path d="M46 60l4 11 11 4-11 4-4 11-4-11-11-4 11-4Z"/><path d="M200 84l3 9 9 3-9 3-3 9-3-9-9-3 9-3Z"/><path d="M190 28l3 8 8 3-8 3-3 8-3-8-8-3 8-3Z"/></g></svg>'
    return i
  }
  function svg(d) {
    var NS = 'http://www.w3.org/2000/svg', v = document.createElementNS(NS, 'svg')
    ;[['width', '18'], ['height', '18'], ['viewBox', '0 0 24 24'], ['fill', 'none'], ['stroke', 'currentColor'], ['stroke-width', '2'], ['stroke-linecap', 'round'], ['stroke-linejoin', 'round'], ['aria-hidden', 'true']].forEach(function (kv) { v.setAttribute(kv[0], kv[1]) })
    var p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); v.appendChild(p)
    return v
  }

  var CSS = [
    // touch-action: manipulation on the page and the chat: no double-tap zoom, so no tap waits for a second one (pinch zoom stays; no user-scalable=no)
    'html,body{touch-action:manipulation}',
    '.lcochat-btn{position:fixed;right:16px;bottom:16px;z-index:2147483000;display:inline-flex;align-items:center;gap:8px;min-height:48px;padding:0 20px;border:0;border-radius:999px;background:#0e2740;color:#fff;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;',
    'font:600 15px/1 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;box-shadow:0 6px 24px rgba(8,20,34,.25)}',
    '.lcochat-btn:hover{background:#14365a}',
    '.lcochat-btn svg{flex:0 0 18px}',
    '.sface{flex:0 0 44px;width:44px;height:51px;margin:-14px 2px 0 0;display:block}',
    '.sface .open,.sface .extra{opacity:0}.sface.talk .open,.sface.think .dots,.sface.done .grin,.sface.done .spark{opacity:1}.sface.talk .smile,.sface.done .smile{opacity:0}',
    '.sface svg{display:block;width:100%;height:100%;overflow:visible}.sface-top{display:flex;align-items:center;gap:16px}.sface-pop{flex:0 0 72px;width:72px;height:79px;margin:0}',
    '.sface-av{flex:0 0 40px;width:40px;height:44px;margin:0}.sface-av:not(.live) *{animation:none}.us:has(+.us) .sface-av{visibility:hidden}',
    '.sface.think .eyes{translate:3px -1.5px}.sface.think .brow.r{translate:0 -5px}.sface.listen .sface-h{rotate:-6deg}.sface .dots circle,.sface .spark path,.sface .open{transform-box:fill-box;transform-origin:center}',
    '.sface.think .dots circle{animation:sfdot 1.2s infinite}.sface.think .dots circle:nth-child(2){animation-delay:.2s}.sface.think .dots circle:nth-child(3){animation-delay:.4s}.sface.talk .open{animation:sftalk .42s ease-in-out infinite alternate}.sface.done .spark path{animation:sfpop 1.1s ease-out infinite}',
    '@keyframes sfdot{0%,60%,100%{transform:none}30%{transform:translateY(-9px)}}@keyframes sftalk{0%{transform:scale(.8,.3)}60%{transform:scale(1.05,1)}100%{transform:scale(.9,.6)}}@keyframes sfpop{0%{transform:scale(0)}50%{transform:scale(1.15)}100%{transform:scale(0)}}',
    'button.lcochat-btn .sface svg{display:block!important;width:100%;height:100%;overflow:visible}',
    'button.lcochat-btn.lcochat-sm .sface{flex-basis:50px;width:50px;height:58px;margin:-8px 0 0}',
    '.sface-h{transform-origin:120px 178px;animation:sfsway 5s ease-in-out infinite}.sface .lid{transform-box:fill-box;transform-origin:center;animation:sfblink 4.6s infinite}',
    '@keyframes sfsway{0%,70%,100%{transform:none}76%{transform:rotate(-7deg)}84%{transform:rotate(6deg)}92%{transform:rotate(-3deg)}}@keyframes sfblink{0%,93%,100%{transform:none}96%{transform:scaleY(.08)}}',
    '@media (prefers-reduced-motion:reduce){.sface *{animation:none!important}}',
    // never over content: the pill sits above the iPhone home bar, the page ends with room for it, and it turns into a round
    // icon button (same aria-label, same tap) while text or a link is under it. "button." beats the pages' inline placeholder style.
    'button.lcochat-btn{bottom:calc(16px + env(safe-area-inset-bottom))}',
    'button.lcochat-btn.lcochat-sm{width:52px;min-height:52px;height:52px;padding:0;gap:0;justify-content:center}',
    'button.lcochat-btn.lcochat-sm span{display:none}',
    'button.lcochat-btn .lcochat-unread{position:absolute;top:-3px;right:-3px;width:14px;height:14px;border-radius:50%;background:#d8b25c;border:2px solid #fff}',
    // hidden while the page scrolls down (back on scroll up, ~600 ms after scrolling stops, and at the page end); transform + opacity only, so it stays
    // in the tab order, and keyboard focus shows it again
    'button.lcochat-btn{transition:transform .2s ease,opacity .2s ease}',
    'button.lcochat-btn.lcochat-hide{transform:translateY(calc(100% + 32px));opacity:0;pointer-events:none}',
    'button.lcochat-btn.lcochat-hide:focus-visible{transform:none;opacity:1;pointer-events:auto}',
    '@media (prefers-reduced-motion:reduce){button.lcochat-btn{transition:none}}',
    // A CABINET DOOR, not a widget (owner 2026-10-23: the glowing pill "looks AI"): a flat navy shaker door with an inset frame line, a brass pull on the right, a serif label.
    // Every 7 s (first after 3 s) the door swings open on its left hinge and closes. No gradient, no glow, no pulse. Off while the chat is open, while hidden and for prefers-reduced-motion.
    'button.lcochat-btn{min-height:54px;padding:0 52px 0 24px;gap:0;border-radius:6px;background:#0e2740;box-shadow:0 0 0 1px #e9dfc8,0 5px 14px rgba(8,20,34,.35);font:600 16px/1 Georgia,"Times New Roman",serif;letter-spacing:.02em;transform:perspective(700px);transform-origin:0 50%;animation:lcochat-door 7s ease-in-out 3s infinite}',
    'button.lcochat-btn:hover{background:#14365a}',
    'button.lcochat-btn:not(.lcochat-sm) svg{display:none}',
    'button.lcochat-btn::before{content:"";position:absolute;inset:5px;border:1px solid rgba(255,255,255,.3);border-radius:2px;pointer-events:none}',
    'button.lcochat-btn::after{content:"";position:absolute;right:17px;top:50%;width:5px;height:24px;margin-top:-12px;border-radius:3px;background:#d3ab5a;box-shadow:inset 1px 0 0 rgba(255,255,255,.5),1px 1px 2px rgba(0,0,0,.35);pointer-events:none}',
    'button.lcochat-btn.lcochat-sm{width:56px;min-height:56px;height:56px;padding:0}',
    'button.lcochat-btn.lcochat-sm::after{display:none}',
    'button.lcochat-btn.open,button.lcochat-btn.lcochat-hide{animation:none}',
    '@keyframes lcochat-door{0%,68%,100%{transform:perspective(700px) rotateY(0)}76%{transform:perspective(700px) rotateY(-34deg)}84%{transform:perspective(700px) rotateY(-34deg)}92%{transform:perspective(700px) rotateY(-6deg)}96%{transform:perspective(700px) rotateY(0)}}',
    '@media (prefers-reduced-motion:reduce){button.lcochat-btn{animation:none}}',
    'body .site-footer .copy{padding-bottom:calc(100px + env(safe-area-inset-bottom))}',
    '.lcochat-btn:focus-visible,.lcochat-panel button:focus-visible,.lcochat-panel a:focus-visible,.lcochat-panel input:focus-visible{outline:3px solid #b4862f;outline-offset:2px}',
    '.lcochat-panel{position:fixed;right:16px;bottom:80px;z-index:2147483001;width:400px;max-width:calc(100vw - 32px);height:min(640px,calc(100vh - 104px));height:min(640px,calc(100dvh - 104px));display:flex;flex-direction:column;background:#fff;color:#14273f;',
    'border-radius:16px;box-shadow:0 16px 48px rgba(8,20,34,.28);overflow:hidden;font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;touch-action:manipulation;-webkit-tap-highlight-color:transparent;-webkit-text-size-adjust:100%}',
    '.lcochat-panel *,.lcochat-panel *::before,.lcochat-panel *::after{box-sizing:border-box}',
    '.lcochat-panel[hidden]{display:none}',
    // header: brand mark, name, Online, the "AI-powered design" label; WhatsApp and close are 48 px with 8 px between them
    '.lcochat-head{display:flex;align-items:center;gap:12px;padding:10px 8px 10px 16px;background:#0e2740;color:#fff;border-bottom:2px solid #b8924a}',
    '.lcochat-av{flex:0 0 40px;width:40px;height:40px;border-radius:50%;display:block;background:#0e2740;object-fit:cover;box-shadow:0 0 0 1px rgba(216,178,92,.6)}',
    '.lcochat-av.sm{flex-basis:32px;width:32px;height:32px}',
    '.lcochat-who{flex:1;min-width:0}',
    '.lcochat-who h2{margin:0;font:600 17px/1.25 Georgia,"Times New Roman",serif;letter-spacing:.01em;color:#fff}',
    '.lcochat-st{display:flex;align-items:center;gap:6px;margin-top:2px;font-size:13px;line-height:1.3;color:#cfd8e3}',
    '.lcochat-mode.ai{display:flex;margin-top:3px;padding:0;border:0;color:#c9b27a;font-size:11px;font-weight:600;letter-spacing:.1em;text-transform:uppercase}',
    '.lcochat-dot.off{background:#9aa3ad}',
    '.lcochat-day{align-self:center;margin:10px 0 2px;padding:2px 12px;color:#51606f;font-size:12px;font-weight:600}',
    '.lcochat-dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:#5fae7e}',
    '.lcochat-hb{display:flex;gap:8px;flex:0 0 auto}',
    '.lcochat-x{flex:0 0 48px;width:48px;height:48px;display:inline-flex;align-items:center;justify-content:center;border:0;border-radius:12px;background:transparent;color:#fff;font-size:28px;line-height:1;cursor:pointer;text-decoration:none}',
    '@media (hover:hover){.lcochat-x:hover{background:rgba(255,255,255,.1)}}',
    // the conversation: calm background, real bubbles, the brand mark once per group of our lines
    '.lcochat-logw{position:relative;flex:1;min-height:0;display:flex;flex-direction:column}',
    '.lcochat-log{flex:1;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding:20px 16px 16px;display:flex;flex-direction:column;gap:6px;background:#faf9f6}',
    '.lcochat-r{display:flex;gap:10px;align-items:flex-end;max-width:88%;margin-top:8px}',
    '.lcochat-r.you{align-self:flex-end;flex-direction:row-reverse}',
    '.lcochat-r.us{align-self:flex-start}',
    '.lcochat-r.us+.lcochat-r.us{margin-top:0}',
    '.lcochat-r.us:has(+.lcochat-r.us) .lcochat-av{visibility:hidden}',
    '.lcochat-c{display:flex;flex-direction:column;gap:4px;min-width:0}',
    '.lcochat-r.you .lcochat-c{align-items:flex-end}',
    '.lcochat-m{padding:10px 14px;border-radius:18px;white-space:pre-wrap;overflow-wrap:anywhere;font-size:15.5px;line-height:1.5}',
    '.lcochat-r.you .lcochat-m{background:#0e2740;color:#fff;border-bottom-right-radius:6px}',
    '.lcochat-r.us .lcochat-m{background:#fff;color:#14273f;border:1px solid #e7e5df;border-bottom-left-radius:6px;box-shadow:0 1px 2px rgba(14,39,64,.05)}',
    '.lcochat-m small{display:block;margin-top:4px;opacity:.75;font-size:12px}',
    '.lcochat-t{font-size:12px;color:#7a7468;padding:0 6px}',
    // our pictures: one = as wide as the bubble; two or more = a two-column grid of square tiles (like a phone's photo message); each tile opens the picture full size
    '.lcochat-pics{display:grid;gap:6px;margin-top:8px}',
    '.lcochat-pics.n2{grid-template-columns:1fr 1fr}',
    '.lcochat-pic{display:block;min-width:0;-webkit-tap-highlight-color:transparent}',
    '.lcochat-img{display:block;max-width:100%;max-height:260px;border-radius:12px;border:1px solid #e7e5df;background:#f6f4ef}',
    '.lcochat-pics.n2 .lcochat-img{width:100%;max-height:none;aspect-ratio:1;object-fit:cover}',
    // a PDF: a file card (badge, name, "Tap to open"), the whole card is the link, 48 px tall at least
    '.lcochat-file{display:flex;align-items:center;gap:10px;margin-top:8px;min-height:48px;padding:8px 12px 8px 8px;border:1px solid #e7e5df;border-radius:12px;background:#f6f4ef;color:#0e2740;text-decoration:none;white-space:normal;-webkit-tap-highlight-color:transparent}',
    '.lcochat-fi{flex:0 0 40px;height:40px;border-radius:8px;background:#b3261e;color:#fff;font:700 12px/40px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;text-align:center}',
    '.lcochat-fn{display:block;font-weight:600;font-size:14px;line-height:1.3;overflow-wrap:anywhere}',
    '.lcochat-file small{display:block;margin-top:2px;font-size:12px;opacity:.75}',
    '.lcochat-fi.doc{background:#0e2740}',
    '.lcochat-r.you .lcochat-file{background:rgba(255,255,255,.1);border-color:rgba(255,255,255,.28);color:#fff}',
    '.lcochat-r.you .lcochat-img{border-color:rgba(255,255,255,.28)}',
    // suggestion chips: 48 px tall, 8 px apart, whole chip is the button
    '.lcochat-chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;max-width:100%}',
    '.lcochat-guide{display:inline-flex;align-items:center;gap:6px;margin-top:8px;min-height:40px;padding:8px 14px;border:1px solid #e7e5df;border-radius:20px;background:#fff;color:#0e2740;font-size:14px;text-decoration:none}',
    '.lcochat-guide::after{content:"\\2197";font-size:13px;color:#51606f}.lcochat-guide:hover{border-color:#0e2740}',
    '.lcochat-chip{display:inline-flex;align-items:center;gap:8px;min-height:48px;min-width:48px;padding:0 18px;border:1px solid #d9d4c8;border-radius:999px;background:#fff;color:#0e2740;font:600 15px/1.1 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}',
    '.lcochat-chip:active:not(:disabled){background:#f3f0ea;border-color:#b4862f}',
    '@media (hover:hover){.lcochat-chip:hover:not(:disabled){border-color:#0e2740;background:#f8f6f1}}',
    '.lcochat-chip:disabled{opacity:.55;cursor:default}',
    // finish chips (web-portal CR finish-preview-other): the door picture in the chip, a magnifier beside it, and the large preview card above the chips
    '.lcochat-qarea{position:relative;max-width:100%}',
    '.lcochat-qkw{display:inline-flex;align-items:center;gap:2px}',
    '.lcochat-qki{flex:0 0 32px;width:32px;height:32px;margin:0 0 0 -10px;border-radius:10px;object-fit:cover;border:1px solid #e7e5df;background:#f3f0ea}',
    '.lcochat-qkz{display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;border:0;border-radius:20px;background:transparent;color:#51606f;cursor:pointer;touch-action:manipulation}',
    '.lcochat-qkz:hover,.lcochat-qkz:focus-visible{color:#0e2740;background:#f3f0ea}.lcochat-qkz:disabled{opacity:.55;cursor:default}',
    '.lcochat-qkp{display:flex;gap:14px;align-items:flex-start;position:absolute;left:0;right:0;bottom:100%;margin-bottom:8px;z-index:2;padding:12px;border:1px solid #e7e5df;border-radius:16px;background:#fff;box-shadow:0 6px 24px rgba(20,39,63,.12)}',
    '.lcochat-qkp-img{flex:0 0 auto;width:132px;height:176px;border-radius:10px;object-fit:contain;border:1px solid #e7e5df;background:#fff;display:block}',
    '.lcochat-qkp-tx{display:flex;flex-direction:column;gap:4px;min-width:0;padding-right:28px}',
    '.lcochat-qkp-tx b{font-size:16px;color:#0e2740}.lcochat-qkp-tx span{font-size:13px;color:#51606f}',
    '.lcochat-qkp-go{margin-top:10px;align-self:flex-start;min-height:44px;padding:0 16px}',
    '.lcochat-qkp-x{position:absolute;top:6px;right:6px;width:32px;height:32px;border:0;border-radius:16px;background:transparent;color:#51606f;font-size:20px;line-height:1;cursor:pointer}',
    '@media (max-width:420px){.lcochat-qkp-img{width:104px;height:140px}}',
    '.lcochat-sw{display:inline-block;width:18px;height:18px;border-radius:50%;border:1px solid rgba(14,39,64,.35);flex:0 0 18px}',
    '.lcochat-nm{font-size:12px;font-weight:600;color:#51606f;margin:0 6px 2px}',
    // first screen: two big cards (the whole card is the button), then the person options
    '.lcochat-route{padding:20px 16px;background:#fff;display:flex;flex-direction:column;gap:12px}',
    '.lcochat-route[hidden]{display:none}',
    '.lcochat-route h3{margin:0 0 4px;font:600 18px/1.3 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#0e2740}',
    '.lcoroute-b{display:flex;align-items:center;gap:14px;width:100%;min-height:72px;padding:14px 16px;border:1px solid #e7e5df;border-radius:14px;background:#fff;color:#14273f;text-align:left;cursor:pointer;font:inherit;text-decoration:none;',
    'touch-action:manipulation;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;transition:background-color .12s,border-color .12s}',
    '.lcoroute-b *{pointer-events:none}',
    '.lcoroute-b:active{background:#f3f0ea;border-color:#b4862f}',
    '@media (hover:hover){.lcoroute-b:hover{border-color:#0e2740}}',
    '.lcoroute-b.ai{background:#0e2740;border-color:#0e2740;color:#fff}',
    '.lcoroute-b.ai:active{background:#14365a}',
    '.lcoroute-ic{flex:0 0 40px;width:40px;height:40px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;background:#f3f0ea;color:#0e2740}',
    '.lcoroute-b.ai .lcoroute-ic{background:rgba(216,178,92,.16);color:#d8b25c}',
    '.lcoroute-b svg{width:22px;height:22px}',
    '.lcoroute-t{flex:1;min-width:0}',
    '.lcoroute-t b{display:block;font-size:16px;font-weight:600}',
    '.lcoroute-t small{display:block;font-size:14px;margin-top:2px;color:#51606f}',
    '.lcoroute-b.ai .lcoroute-t small{color:#cfd8e3}',
    '.lcoroute-back{align-self:flex-start;min-height:48px;min-width:48px;margin-left:-12px;padding:0 12px;border:0;border-radius:10px;background:transparent;color:#0e2740;font:600 15px/1 system-ui,sans-serif;text-decoration:underline;cursor:pointer}',
    '.lcochat-route.bar{flex-direction:row;align-items:center;justify-content:space-between;gap:8px;padding:0 8px 0 16px;border-bottom:1px solid #e7e5df;font-size:14px;color:#51606f}',
    '.lcochat-switch{min-height:48px;padding:0 10px;border:0;border-radius:10px;background:transparent;color:#0e2740;font:600 14px/1 system-ui,sans-serif;text-decoration:underline;cursor:pointer}',
    '.lcochat-switch:disabled{opacity:.5;cursor:default}',
    '.lcochat-panel.picking .lcochat-logw,.lcochat-panel.picking .lcochat-err,.lcochat-panel.picking .lcochat-box,.lcochat-panel.picking .lcochat-gate{display:none}',
    '.lcochat-panel.picking .lcochat-route{flex:1;justify-content:flex-start;overflow-y:auto}',
    '.route-pick{border:0;margin:6px 0 10px;padding:0}.route-pick legend{padding:0;font-weight:600;margin-bottom:6px}.route-pick label{display:flex;gap:8px;align-items:center;margin:4px 0;font-size:15px}',
    '.lcochat-panel.gating .lcochat-logw,.lcochat-panel.gating .lcochat-err,.lcochat-panel.gating .lcochat-box{display:none}',
    '.lcochat-gate{flex:1;display:flex;flex-direction:column;justify-content:center;gap:16px;padding:24px 20px;background:#fff;overflow-y:auto}',
    '.lcochat-gate[hidden]{display:none}',
    '.lcochat-gate h3{margin:0;font:600 18px/1.35 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#0e2740}',
    '.lcochat-gate-f{display:flex;flex-direction:column;gap:12px}',
    '.lcochat-gate-f input{min-height:52px;padding:0 16px;border:1px solid #cfc9bd;border-radius:12px;font:inherit;font-size:16px;color:#14273f;background:#fff}',
    '.lcochat-gate-go{min-height:52px;border:0;border-radius:12px;background:#0e2740;color:#fff;font:600 16px/1 system-ui,sans-serif;cursor:pointer;touch-action:manipulation}',
    '.lcochat-gate-go:hover{background:#14365a}',
    '.lcochat-gate-msg{min-height:18px;font-size:14px;color:#8a1c12}',
    '.lcochat-gate-note{margin:0;font-size:14px;color:#51606f}',
    '.lcochat-gate-note a{color:#0e2740;font-weight:600}',
    '.lcochat-seenl{align-self:flex-end;font-size:12px;color:#51606f;margin:2px 6px 0}',
    '.lcochat-still{font-size:12px;color:#7a7468;margin:2px 6px 0}',
    // typing: three dots in a bubble and a shimmering caption
    '.lcochat-typing .lcochat-m{display:flex;gap:5px;align-items:center;padding:14px 16px}',
    '.lcochat-typing i{width:7px;height:7px;border-radius:50%;background:#9aa3ad;animation:lcochat-b 1.2s infinite ease-in-out}',
    '.lcochat-typing i:nth-child(2){animation-delay:.15s}.lcochat-typing i:nth-child(3){animation-delay:.3s}',
    '.lcochat-tcap{background:linear-gradient(90deg,#7a7468 0%,#7a7468 35%,#d6cfc0 50%,#7a7468 65%,#7a7468 100%);background-size:250% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:lcochat-sh 2.2s linear infinite}',
    '@keyframes lcochat-b{0%,60%,100%{transform:translateY(0);opacity:.5}30%{transform:translateY(-4px);opacity:1}}',
    '@keyframes lcochat-sh{from{background-position:100% 0}to{background-position:0 0}}',
    '@media (prefers-reduced-motion:reduce){.lcochat-typing i{animation:none;opacity:.7}.lcochat-tcap{animation:none;background:none;color:#7a7468}}',
    '.lcochat-down{position:absolute;left:50%;bottom:12px;transform:translateX(-50%);width:48px;height:48px;border:1px solid #e7e5df;border-radius:50%;background:#fff;color:#0e2740;display:inline-flex;align-items:center;justify-content:center;box-shadow:0 4px 14px rgba(8,20,34,.15);cursor:pointer}',
    '.lcochat-down[hidden]{display:none}',
    // the jump button never covers the last bubble: while it shows, the log keeps a strip at the bottom for it (owner 2026-10-24, T-261024-10)
    '.lcochat-log.has-down{padding-bottom:72px}',
    '.lcochat-err{padding:8px 16px;font-size:14px;background:#fdecea;color:#8a1c12}',
    '.lcochat-err[hidden]{display:none}',
    // the composer: one rounded box (photos, the message, then photo and send buttons), 16 px text so iOS does not zoom
    '.lcochat-box{padding:8px 12px calc(12px + env(safe-area-inset-bottom));background:#fff;border-top:1px solid #efece5}',
    '.lcochat-pi{display:flex;flex-direction:column;border:1px solid #d9d4c8;border-radius:20px;background:#fff;transition:border-color .12s,box-shadow .12s}',
    '.lcochat-pi:focus-within{border-color:#0e2740;box-shadow:0 0 0 3px rgba(180,134,47,.22)}',
    '.lcochat-pi textarea{display:block;width:100%;min-height:48px;max-height:140px;resize:none;overflow-y:auto;margin:0;padding:12px 16px 4px;border:0;outline:0;background:transparent;font:inherit;font-size:16px;line-height:1.45;color:#14273f}',
    '.lcochat-row{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px;padding:0 4px 4px}',
    '.lcochat-ic,.lcochat-send{flex:0 0 48px;width:48px;height:48px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;touch-action:manipulation}',
    '.lcochat-ic{border:0;background:transparent;color:#51606f}',
    '.lcochat-ic.hot{color:#0e2740;box-shadow:inset 0 0 0 2px #b4862f}',
    '.lcochat-send{border:0;background:#0e2740;color:#fff}',
    '.lcochat-send:hover{background:#14365a}',
    '.lcochat-send:disabled,.lcochat-ic[aria-disabled=true]{opacity:.4;cursor:default}',
    '.lcochat-ask{position:relative;min-width:240px;padding-right:52px}',
    '.lcochat-ask-x{position:absolute;top:0;right:0;width:48px;height:48px;border:0;background:transparent;color:#7a7468;font-size:18px;line-height:1;cursor:pointer;border-radius:50%}',
    '.lcochat-ask-f{display:flex;gap:8px;margin-top:10px;align-items:center}',
    '.lcochat-ask-f input{flex:1;min-width:0;min-height:48px;padding:0 14px;border:1px solid #cfc9bd;border-radius:24px;font:inherit;font-size:16px}',
    '.lcochat-ask-f button{flex:0 0 48px;width:48px;height:48px;border:0;border-radius:50%;background:#0e2740;color:#fff;display:inline-flex;align-items:center;justify-content:center;cursor:pointer}',
    '.lcochat-ask-msg{margin-top:4px;font-size:13px;color:#8a1c12}',
    '.lcochat-mini{min-height:48px;padding:0 16px;border:0;border-radius:12px;background:#0e2740;color:#fff;font:600 14px/1 system-ui,sans-serif;cursor:pointer}',
    '.lcochat-mini.alt{background:#f3f0ea;color:#0e2740;border:1px solid #e7e5df}',
    '.lcochat-tools{display:flex;flex-wrap:wrap;gap:8px;padding:8px 8px 0;align-items:center;font-size:13px}',
    '.lcochat-tools:empty{display:none}',
    '@media (max-width:520px){.lcochat-panel{inset:0;width:auto;max-width:none;height:auto;border-radius:0;box-shadow:none}.lcochat-head{padding-top:calc(10px + env(safe-area-inset-top))}.lcochat-btn.open{display:none}}',
    '.lcocat{position:fixed;inset:0;z-index:2147483002;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(8,20,34,.55)}',
    '.lcocat[hidden]{display:none}',
    '.lcocat-card{position:relative;display:flex;width:760px;max-width:100%;max-height:calc(100dvh - 32px);overflow:auto;background:#fff;color:#1b2733;border-radius:14px;box-shadow:0 12px 40px rgba(8,20,34,.35);font:15px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}',
    '.lcocat-img{flex:0 0 42%;min-height:0;overflow:hidden;background:#0e2740}',
    '.lcocat-img img{display:block;width:100%;height:100%;object-fit:cover;object-position:top}',
    '.lcocat-tx{flex:1;display:flex;flex-direction:column;justify-content:center;align-items:flex-start;padding:36px 32px}',
    '.lcocat-tx h2{margin:0 0 10px;font:600 26px/1.15 Georgia,"Times New Roman",serif;color:#0e2740}',
    '.lcocat-tx p{margin:0 0 20px;color:#4a5560}',
    '.lcocat-go{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:48px;padding:0 24px;border-radius:8px;background:#b4862f;color:#fff;font-weight:600;text-decoration:none}',
    '.lcocat-go:hover{background:#9a7226}',
    '.lcocat-go{border:0;cursor:pointer;font:inherit;font-weight:600}.lcocat-acts{display:flex;flex-wrap:wrap;gap:10px;align-items:center}',
    '.lcocat-alt{display:inline-flex;align-items:center;min-height:48px;padding:0 18px;border:1px solid #b4862f;border-radius:8px;color:#0e2740;font-weight:600;text-decoration:none}.lcocat-alt:hover{background:#f6f1e7}',
    '.lcocat-bar .lcocat-alt{display:none}',
    // the top announcement bar on every page (T-261024-23): one line, our own link, closable for good (ANN_KEY)
    '.lcoann{position:relative;z-index:2147483000;display:flex;align-items:center;justify-content:center;gap:12px;padding:8px 48px 8px 16px;background:#0e2740;color:#fff;font:14px/1.35 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;text-align:center}',
    '.lcoann a{color:#e9c983;font-weight:600;text-decoration:underline;text-underline-offset:3px;white-space:nowrap}',
    '.lcoann-x{position:absolute;right:6px;top:50%;transform:translateY(-50%);width:36px;height:36px;border:0;border-radius:50%;background:none;color:#fff;font-size:22px;line-height:1;cursor:pointer}.lcoann-x:hover{background:rgba(255,255,255,.12)}',
    '.lcoann[hidden]{display:none}',
    // the Black Friday bar (owner 2026-10-31; last chance in red, owner 2026-11-28 #181): red, white text, white underlined links, wraps on phones
    // the Free shipping bar (owner 2026-11-07): one slim line under the Black Friday / membership bar; its own class, so the announcement-bar tests and the first-bar rule stay as they are
    '.fsbar{position:relative;z-index:2147483000;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:2px 12px;padding:5px 48px 5px 16px;background:#0e2740;color:#fff;font:14px/1.35 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;text-align:center}',
    '.fsbar a{color:#e9c983;font-weight:400;font-size:13px;text-decoration:underline;text-underline-offset:3px;white-space:nowrap}.fsbar b{font-weight:600}',
    '.fsbar[hidden]{display:none}',
    'div.bfbar{background:#b3121b;flex-wrap:wrap;row-gap:2px;column-gap:12px}div.bfbar b{font-weight:700}div.bfbar a{color:#fff}div.bfbar a.bfd{font-weight:400;font-size:13px;color:#fff}',
    '.lcooffer{margin:0 0 14px;padding:12px 14px;border-left:3px solid #e9c983;background:#0e2740;color:#fff;font:15px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}',
    '.lcocat-x{position:absolute;top:6px;right:6px;width:44px;height:44px;border:0;border-radius:50%;background:rgba(255,255,255,.9);color:#0e2740;font-size:26px;line-height:1;cursor:pointer}',
    '.lcocat-go:focus-visible,.lcocat-x:focus-visible{outline:3px solid #0e2740;outline-offset:2px}',
    '@media (max-width:620px){.lcocat-card{flex-direction:column}.lcocat-img{flex:0 0 150px}.lcocat-tx{padding:22px 20px 24px}.lcocat-tx h2{font-size:22px}}',
    // Phones: a small banner above the chat button, no dimmed overlay; the whole cover shows (contain) and the x has its own corner.
    '.lcocat.lcocat-bar{top:auto;padding:0 8px calc(76px + env(safe-area-inset-bottom));background:none;pointer-events:none}',
    '.lcocat-bar .lcocat-card{pointer-events:auto;flex-direction:row;align-items:center;gap:12px;width:100%;max-height:none;overflow:visible;padding:10px 46px 10px 10px;border-radius:12px;box-shadow:0 6px 24px rgba(8,20,34,.3)}',
    '.lcocat-bar .lcocat-img{flex:0 0 60px;height:78px;background:none}',
    '.lcocat-bar .lcocat-img img{object-fit:contain}',
    '.lcocat-bar .lcocat-tx{padding:0}',
    '.lcocat-bar .lcocat-tx h2{margin:0 0 6px;font-size:17px}',
    '.lcocat-bar .lcocat-tx p{display:none}',
    '.lcocat-bar .lcocat-go{min-height:40px;padding:0 14px;font-size:14px}',
    '.lcocat-bar .lcocat-x{top:0;right:0;background:none}',
    '@media print{.lcocat{display:none}.lcochat-btn,.lcochat-panel{display:none}}',
    // The Black Friday popup (lcobf) and the contact band before the footer (lcoband), owner 2026-11-17. The site's own tokens with their values as fallbacks
    // (navy #0e2740, gold #b4862f, panel #f3f0ea, Fraunces / Hanken Grotesk already served from /fonts); inputs 16 px (no iOS zoom), targets 48 px; fits 320 px.
    '.lcobf {position:fixed;inset:0;z-index:2147483002;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(8,20,34,.55)}',
    '[hidden].lcobf {display:none}',
    '.lcobf-card {position:relative;display:flex;width:780px;max-width:100%;max-height:calc(100dvh - 32px);overflow:auto;background:#fff;color:var(--ink,#14273f);border-radius:14px;box-shadow:0 12px 40px rgba(8,20,34,.35);font:16px/1.5 var(--sans,"Hanken Grotesk",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif);outline:none}',
    '.lcobf-top {padding:26px 56px 20px 24px;background:#000;color:#fff}',
    '.lcobf-pic {flex:0 0 40%;min-height:100%;background:#0e2740 url(/hero-kitchen-800.webp) center/cover no-repeat}',
    '.lcobf-main {flex:1 1 auto;min-width:0}',
    '@media (max-width:719px){.lcobf-pic {display:none}.lcobf-card {width:440px}}',
    // slow, soft entrance (owner 2026-11-17: "have a slow display animation"); none for people who ask for less motion
    '.lcobf {animation:lcobf-fade .7s ease both}.lcobf-card {animation:lcobf-rise .9s cubic-bezier(.2,.7,.2,1) .1s both}',
    '@keyframes lcobf-fade{from{background-color:rgba(8,20,34,0)}to{background-color:rgba(8,20,34,.55)}}@keyframes lcobf-rise{from{transform:translateY(24px) scale(.97)}to{transform:none}}',
    '@media (prefers-reduced-motion:reduce){.lcobf,.lcobf-card {animation:none}}',
    '.lcobf-eye {margin:0 0 6px;color:#ff6b6b;font-size:13px;font-weight:700;letter-spacing:.08em;text-transform:uppercase}',
    '.lcobf-top h2{margin:0;font:500 30px/1.1 var(--serif,"Fraunces",Georgia,"Times New Roman",serif);color:#fff}',
    '.lcobf-body {padding:18px 24px 22px}',
    '.lcobf-body>p{margin:0 0 14px;color:var(--soft,#51606f)}',
    '.lcobf-body>p a,.lcobf-priv a,.lcoband a{color:var(--navy,#0e2740);text-decoration:underline;text-underline-offset:2px}',
    '.lcobf-x {position:absolute;top:6px;right:6px;width:44px;height:44px;border:0;border-radius:50%;background:none;color:#fff;font-size:28px;line-height:1;cursor:pointer}',
    '.lcobf label,.lcoband label.lcof-l {display:block;margin:0 0 12px;font-size:14px;font-weight:600;color:var(--ink,#14273f)}',
    '.lcobf input,.lcoband input:not([type=checkbox]),.lcoband select,.lcoband textarea{display:block;box-sizing:border-box;width:100%;min-height:48px;margin-top:4px;padding:10px 12px;border:1px solid #c9ccd1;border-radius:8px;background:#fff;color:var(--ink,#14273f);font-size:16px;line-height:1.4;font-weight:400;font-family:inherit}',
    '.lcoband textarea{min-height:96px;resize:vertical}',
    '.lcobf-pick {border:0;margin:0 0 12px;padding:0;display:flex;gap:8px;flex-wrap:wrap}',
    '.lcobf-pick legend{font-size:14px;font-weight:600;margin:0 0 6px;padding:0;color:var(--ink,#14273f)}',
    '.lcobf .lcobf-pick label{display:flex;align-items:center;gap:6px;margin:0;padding:8px 12px;border:1px solid #c9ccd1;border-radius:8px;font-weight:500;cursor:pointer}',
    '.lcobf .lcobf-pick input{width:auto;min-height:0;margin:0;display:inline-block}',
    '.lcobf input:focus,.lcoband input:focus,.lcoband select:focus,.lcoband textarea:focus{outline:2px solid var(--gold,#b4862f);outline-offset:1px;border-color:var(--gold,#b4862f)}',
    '.lcobf [aria-invalid=true],.lcoband [aria-invalid=true]{border-color:#b3261e}',
    '.lcof-go {display:flex;align-items:center;justify-content:center;width:100%;min-height:48px;margin-top:4px;padding:0 20px;border:0;border-radius:8px;background:var(--navy,#0e2740);color:#fff;font-size:16px;font-weight:600;line-height:1;font-family:inherit;cursor:pointer}',
    '.lcof-go:hover{background:#14365a}.lcof-go:disabled{opacity:.6;cursor:default}',
    '.lcof-msg {margin:10px 0 0;font-size:14px;color:#b3261e}.lcof-msg:empty{display:none}',
    '.lcof-ok {margin:0;padding:14px 16px;border-radius:8px;background:#eef5ee;color:#1d4d2b;font-weight:600}',
    '.lcobf-priv {margin:10px 0 0;font-size:13px;color:var(--soft,#51606f)}',
    '.lcobf-never {display:block;min-height:44px;margin:8px auto 0;padding:0 12px;border:0;background:none;color:var(--soft,#51606f);font-size:14px;line-height:1;font-family:inherit;text-decoration:underline;cursor:pointer}',
    '.lcobf-x:focus-visible,.lcobf-never:focus-visible,.lcof-go:focus-visible{outline:3px solid var(--gold,#b4862f);outline-offset:2px}',
    '.lcoband {padding:56px 16px 64px;background:var(--panel,#f3f0ea);color:var(--ink,#14273f);font-family:var(--sans,"Hanken Grotesk",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif)}',
    '.lcoband-in {max-width:620px;margin:0 auto}',
    '.lcoband h2{margin:0;text-align:center;font:500 clamp(28px,4vw,38px)/1.15 var(--serif,"Fraunces",Georgia,"Times New Roman",serif);color:var(--navy,#0e2740)}',
    '.lcoband-sub {margin:10px auto 0;max-width:520px;text-align:center;color:var(--soft,#51606f);font-size:16px;line-height:1.55}',
    '.lcoband-div {display:flex;align-items:center;gap:14px;margin:22px auto 26px;max-width:320px}',
    '.lcoband-div::before,.lcoband-div::after{content:"";flex:1;height:1px;background:var(--gold,#b4862f);opacity:.55}',
    '.lcoband-div img{display:block;width:40px;height:40px;border-radius:50%}',
    '.lcoband-row {display:grid;grid-template-columns:1fr 1fr;gap:0 14px}',
    '@media (max-width:560px){.lcoband-row {grid-template-columns:1fr}.lcoband {padding:44px 16px 52px}}',
    '.lcoband label.lcof-c {display:flex;align-items:flex-start;gap:10px;margin:2px 0 16px;font-size:14px;font-weight:400;color:var(--soft,#51606f);line-height:1.45}',
    '.lcoband label.lcof-c input{flex:0 0 20px;width:20px;height:20px;margin:1px 0 0;accent-color:var(--navy,#0e2740)}',
    '.lcof-opt {font-weight:400;color:var(--soft,#51606f)}',
    // short screens (phones): a tighter card so Send and "Don't show this again" stay in view without scrolling it
    '@media (max-height:760px){.lcobf {padding:10px}.lcobf-card {max-height:calc(100dvh - 20px)}.lcobf-top {padding:16px 52px 12px 18px}.lcobf-eye {margin-bottom:2px;font-size:12px}.lcobf-top h2{font-size:24px}',
    '.lcobf-body {padding:12px 18px 12px}.lcobf-body>p{margin-bottom:8px;font-size:15px;line-height:1.4}.lcobf label{margin-bottom:8px}.lcobf input{min-height:44px;padding:8px 12px}',
    '.lcobf-priv {margin-top:6px;font-size:12px;line-height:1.35}.lcobf-never {min-height:40px;margin-top:2px}}',
    '@media print{.lcobf,.lcoband {display:none}}',
    // PHONES AND THE KEYBOARD (owner 2026-11-18: "chat experience on mobile is glitchy when the keyboard opens and closes"). The open panel is sized to the VISUAL viewport
    // through --lco-vvh / --lco-vvt (set on <html> from window.visualViewport, once a frame), so the composer sits right on the keyboard on iOS Safari and Android Chrome alike;
    // the page behind does not move (html.lco-locked: body position:fixed, restored on close). With the keyboard up the home-bar inset under the composer goes.
    '@media (max-width:520px){.lcochat-panel.lcochat-vv{top:var(--lco-vvt,0px);bottom:auto;height:var(--lco-vvh,100vh)}.lcochat-panel.lcochat-kb .lcochat-box{padding-bottom:8px}}',
    '.lcochat-panel{overscroll-behavior:contain}html.lco-locked,html.lco-locked body{overscroll-behavior:none}',
    // the site's menu on phones while it is open: the page behind is locked, the menu scrolls inside itself when it is taller than the screen
    '.nav.lco-navscroll{overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}',
    // the popup on a locked phone page fits the visible part (above the keyboard), and scrolls inside
    'html.lco-locked .lcobf{top:var(--lco-vvt,0px);bottom:auto;height:var(--lco-vvh,100%)}html.lco-locked .lcobf-card{max-height:100%}',
    // EMAIL ASKS (owner 2026-11-18: "the button asking for email isn't smooth"): pressed at once, a spinner while it works, the message in a reserved slot (no jump), 44 px+ targets
    '@keyframes lco-spin{to{transform:rotate(360deg)}}',
    '.lco-busy{cursor:progress}.lco-busy::after{content:"";flex:0 0 16px;width:16px;height:16px;margin-left:10px;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;animation:lco-spin .7s linear infinite}',
    '.lcof-go,.lcochat-gate-go,.lcochat-mail button{touch-action:manipulation;-webkit-tap-highlight-color:transparent;transition:background-color .1s,transform .1s}',
    '.lcof-go:active:not(:disabled),.lcochat-gate-go:active,.lcochat-mail button:active:not(:disabled){transform:scale(.98);background:#14365a}',
    '.lcof-go.lco-busy:disabled{opacity:.85}',
    // the popup: the error takes the privacy line's place (same slot, so nothing below moves); the band: a slot two lines tall
    '.lcobf .lcof-slot{display:grid;margin-top:10px}.lcobf .lcof-slot>p{grid-area:1/1;margin:0}.lcobf .lcof-slot .lcof-msg{display:block;font-size:13px;line-height:1.35}.lcobf .lcof-slot .lcof-msg:not(:empty)+.lcobf-priv{visibility:hidden}',
    '.lcoband .lcof-msg{display:block;min-height:2.9em;line-height:1.45}',
    '.lcochat-gate-msg{min-height:3em;line-height:1.5}',
    '.lcochat-panel.picking .lcochat-mail,.lcochat-panel.gating .lcochat-mail{display:none}',
    // the visitor's email, one line under the header: "If you miss our reply, we'll remind you at ... · Edit"; Edit = one field with Save and Cancel, in place
    '.lcochat-mail{display:flex;align-items:center;gap:8px;min-height:44px;padding:2px 8px 2px 16px;border-bottom:1px solid #e7e5df;background:#fff;font-size:13px;line-height:1.35;color:#51606f}',
    '.lcochat-mail[hidden]{display:none}',
    '.lcochat-mail-t{flex:1;min-width:0;overflow-wrap:anywhere}.lcochat-mail-t b{color:#0e2740;font-weight:600}',
    '.lcochat-mail-e{flex:0 0 auto;min-width:44px;min-height:44px;padding:0 10px;border:0;border-radius:10px;background:transparent;color:#0e2740;font:600 14px/1 system-ui,sans-serif;text-decoration:underline;cursor:pointer}',
    '.lcochat-mail.editing{display:block;padding:10px 12px 6px}',
    '.lcochat-mail-l{display:block;margin:0 0 6px;font-size:14px;font-weight:600;color:#0e2740}',
    '.lcochat-mail-row{display:flex;gap:8px;align-items:center}',
    '.lcochat-mail-row input{flex:1;min-width:0;min-height:48px;padding:0 14px;border:1px solid #cfc9bd;border-radius:12px;font:inherit;font-size:16px;color:#14273f;background:#fff}',
    '.lcochat-mail-row input[aria-invalid=true]{border-color:#b3261e}',
    '.lcochat-mail-s,.lcochat-mail-c{display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto;min-width:64px;min-height:48px;padding:0 14px;border:0;border-radius:12px;font:600 15px/1 system-ui,sans-serif;cursor:pointer}',
    '.lcochat-mail-s{background:#0e2740;color:#fff}.lcochat-mail-s:disabled{opacity:.85}.lcochat-mail-c{background:#f3f0ea;color:#0e2740}',
    '.lcochat-mail-slot{display:grid;min-height:2.7em;margin-top:4px;font-size:13px;line-height:1.35}.lcochat-mail-slot>div{grid-area:1/1;margin:0}',
    '.lcochat-mail-msg{color:#8a1c12}.lcochat-mail-msg:not(:empty)+.lcochat-mail-note{visibility:hidden}.lcochat-mail-note{color:#51606f}',
    // the site's own lead forms (/contact, product pages, membership) are 15 px: 16 px on phones, so iOS does not zoom into them
    '@media (max-width:760px){form[data-lead] input,form[data-lead] textarea,form[data-lead] select,form.member-form input,form.member-form textarea,form.member-form select{font-size:16px}}'
  ].join('')

  var modeLine
  function applyMode(m) {
    if (m) state.mode = m
    var h = humanMode()
    if (modeLine) { modeLine.textContent = h ? 'You are talking with a person' : aiName() + ', AI assistant'; modeLine.classList.toggle('ai', !h); modeLine.hidden = !state.id && !state.route; modeLine.style.display = modeLine.hidden ? 'none' : '' }   // .lcochat-st is display:flex, which beats [hidden]
    paintRoute(); paintMail()
  }
  var gate, gateIn, gateGo, gateMsg
  // Before the first message: the email step (mode 'first', no stored email, no conversation yet). Returning visitors skip it.
  function applyGate(message) {
    if (!panel) return
    var need = state.emailMode === 'first' && !state.email && !state.id && !picking()
    panel.classList.toggle('gating', need); gate.hidden = !need
    btn.setAttribute('data-track', need ? 'chat-open-gate' : 'chat-open')
    if (need && message) gateMsg.textContent = message
    var step = need ? 'gate' : picking() ? 'pick' : 'chat', changed = step !== gateWas; gateWas = step
    paintMail()
    if (step === 'chat' && aiAsk) { var q = aiAsk; aiAsk = ''; if (ta.value.trim() === q) send() }
    // Focus only when the step really changed, and on a phone only when the keyboard is already up (Start chat moves it from the email field to the message box,
    // in the same task, so the keyboard stays). It used to focus on EVERY call: the config read that every open makes, and the route tap, popped the phone keyboard
    // over the room chips right after opening (owner 2026-11-18, "glitchy when the keyboard opens and closes").
    if (!state.open || !changed || step === 'pick') return
    var a = document.activeElement, typing = a && panel.contains(a) && /^(INPUT|TEXTAREA)$/.test(a.tagName)
    if (lastPtr === 'touch' && !typing) return
    try { (need ? gateIn : ta).focus({ preventScroll: true }) } catch (e) { /* ignore */ }
  }
  var gateWas = null
  var dot, stText, checked = 0, btn, panel, log, err, ta, sendB, photoIn, photoB, chips, headAv, routeBox, downB

  function headers(extra) {
    var h = { 'x-lco-design': '1' }
    if (state.id) h['x-lco-visit'] = state.id
    for (var k in extra) h[k] = extra[k]
    return h
  }
  function showErr(t) { err.textContent = t || ''; err.hidden = !t }
  function fallback(msg) {
    showErr(msg || 'Chat is not available right now. You can still open the full design tool and leave a message there.')
  }

  function avatar(sm, ai) { if (ai && !humanMode()) return selene('sface-av'); var i = el('img', 'lcochat-av' + (sm ? ' sm' : '')); i.src = MARK; i.alt = ''; i.width = i.height = sm ? 32 : 40; i.decoding = 'async'; i.setAttribute('aria-hidden', 'true'); return i }
  function stamp(v) {
    var d = toDate(v)
    var h = d.getHours(), m = d.getMinutes()
    return (h % 12 || 12) + ':' + (m < 10 ? '0' : '') + m + ' ' + (h < 12 ? 'AM' : 'PM')
  }
  function dayKey(d) { return d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate() }
  function dayLabel(d) {
    var now = new Date(), y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)
    if (dayKey(d) === dayKey(now)) return 'Today'
    if (dayKey(d) === dayKey(y)) return 'Yesterday'
    var M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
    return M[d.getMonth()] + ' ' + d.getDate() + (d.getFullYear() !== now.getFullYear() ? ', ' + d.getFullYear() : '')
  }
  // A centred 'Today' / 'Yesterday' / 'Oct 17' chip whenever the day changes from the last stamped line (viewer's local time zone).
  function daySep(d) {
    var k = dayKey(d)
    if (state.day === k) return
    state.day = k
    var n = el('div', 'lcochat-day', dayLabel(d)); n.setAttribute('role', 'separator')
    if (state.typing) log.insertBefore(n, state.typing); else log.appendChild(n)
  }
  function toDate(v) {
    var d = null
    if (typeof v === 'number') d = new Date(v < 1e12 ? v * 1000 : v)
    else if (typeof v === 'string' && v) d = new Date(v)
    return d && !isNaN(d.getTime()) ? d : new Date()
  }
  // the files WE sent (server: files [{ name, type, url }], url = a same-origin link signed for that one file; BT-261027-568, 2026-11-04: these used to show as a bare
  // "Photo sent: Plan.png" with nothing to open). Pictures show in the bubble itself, each tap opens it full size; a PDF is a file card; nothing without our url is drawn
  var OUR_FILE = /^\/design\/api\/visit\/file\/[\w-]+\?s=[0-9a-f]+$/
  function ourFiles(b, files) {
    var mine = files.filter(function (f) { return OUR_FILE.test(String(f && f.url || '')) })
    var pics = mine.filter(function (f) { return /^image\//.test(String(f.type || '')) })
    if (pics.length) {
      var g = el('div', 'lcochat-pics' + (pics.length > 1 ? ' n2' : ''))
      pics.forEach(function (f) {
        var nm = String(f.name || 'picture'), a = el('a', 'lcochat-pic'); a.href = f.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.setAttribute('aria-label', 'Open ' + nm + ' full size')
        var im = el('img', 'lcochat-img'); im.alt = nm; im.decoding = 'async'
        // not lazy: the newest line is the one on screen, and a lazy picture inside a scrolled box can stay blank. A picture that loads under a reader at the bottom keeps him there
        im.addEventListener('load', function () { if (log.scrollHeight - log.scrollTop - log.clientHeight - im.offsetHeight < 160) scrollDown() })
        im.src = f.url
        a.appendChild(im); g.appendChild(a)
      })
      b.appendChild(g)
    }
    mine.filter(function (f) { return pics.indexOf(f) < 0 }).forEach(function (f) {
      var nm = String(f.name || 'file'), a = el('a', 'lcochat-file'); a.href = f.url; a.target = '_blank'; a.rel = 'noopener noreferrer'
      a.appendChild(el('span', 'lcochat-fi', /pdf/i.test(String(f.type || '')) ? 'PDF' : 'FILE'))
      var t = el('span', ''); t.appendChild(el('span', 'lcochat-fn', nm)); t.appendChild(el('small', '', 'Tap to open')); a.appendChild(t)
      b.appendChild(a)
    })
  }
  function fileSize(n) { n = Number(n) || 0; return !n ? '' : n < 1048576 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toFixed(1).replace(/\.0$/, '') + ' MB' }
  function fileBadge(name, type) { var x = (/\.([a-z0-9]{2,4})$/i.exec(String(name || '')) || [])[1]; return /pdf/i.test(String(type || '')) ? 'PDF' : x ? x.toUpperCase() : 'FILE' }
  function fileChip(f) {
    var nm = String(f && f.name || 'file'), c = el('div', 'lcochat-file'), b = fileBadge(nm, f && f.type)
    c.appendChild(el('span', 'lcochat-fi' + (b === 'PDF' ? '' : ' doc'), b))
    var t = el('span', ''); t.appendChild(el('span', 'lcochat-fn', nm)); var sz = fileSize(f && f.size); if (sz) t.appendChild(el('small', '', sz)); c.appendChild(t)
    return c
  }
  function yourFiles(b, photos) {
    var pics = photos.filter(function (p) { return p && OUR_FILE.test(String(p.url || '')) && /^image\//.test(String(p.type || '')) })
    if (pics.length) {
      var g = el('div', 'lcochat-pics' + (pics.length > 1 ? ' n2' : ''))
      pics.forEach(function (p) { var im = el('img', 'lcochat-img'); im.alt = String(p.name || 'photo'); im.decoding = 'async'; im.src = p.url; g.appendChild(im) })
      b.appendChild(g)
    }
    photos.filter(function (p) { return pics.indexOf(p) < 0 }).forEach(function (p) { b.appendChild(fileChip(p)) })
  }
  function row(from, textNode, time, photos, human, name, files) {
    var r = el('div', 'lcochat-r ' + from)
    if (from === 'us') r.appendChild(avatar(true, !human))
    var c = el('div', 'lcochat-c')
    if (from === 'us' && human && name) c.appendChild(el('span', 'lcochat-nm', String(name).split(/\s+/)[0].slice(0, 24)))
    var b = el('div', 'lcochat-m')
    var ours = from === 'us' && files && files.length
    // a line that is only our file ("[File] Plan.png (398687 B)") shows the file, not that label
    if (textNode != null && !(ours && /^\[File\] /.test(String(textNode)))) b.appendChild(document.createTextNode(String(textNode)))
    if (ours) ourFiles(b, files)
    if (from === 'you' && photos && photos.length) yourFiles(b, photos)
    c.appendChild(b)
    if (time) c.appendChild(el('span', 'lcochat-t', time))
    r.appendChild(c)
    return r
  }
  function hideTyping() {
    clearTimeout(state.typingTimer)
    if (state.typing && state.typing.parentNode) state.typing.parentNode.removeChild(state.typing)
    state.typing = null; state.still = null; state.humanTyping = false
  }
  // Honest typing (owner 2026-10-21): the dots show ONLY while the server says a reply is really being written (typing: true on
  // GET visit/messages), and go when it says typing: false or the reply lands. No timer ever starts or keeps them.
  function showTyping(caption, person) {
    hideTyping(); state.humanTyping = true
    var r = el('div', 'lcochat-r us lcochat-typing'); r.setAttribute('aria-label', caption || T.typingUs)
    r.appendChild(avatar(true, !person))
    var c = el('div', 'lcochat-c')
    var b = el('div', 'lcochat-m'); b.appendChild(el('i')); b.appendChild(el('i')); b.appendChild(el('i'))
    c.appendChild(b); c.appendChild(el('div', 'lcochat-still lcochat-tcap', caption || T.typingUs)); r.appendChild(c); log.appendChild(r); state.typing = r; face(); scrollDown()
  }
  var faceT = 0, faceM = ''
  function face(m, ms) {
    if (m) { clearTimeout(faceT); faceM = m; faceT = setTimeout(function () { faceM = ''; face() }, ms) }
    if (!log) return
    var rows = log.querySelectorAll('.us'), last = rows[rows.length - 1]
    Array.prototype.forEach.call(log.querySelectorAll('.sface-av'), function (x) {
      x.className = 'sface sface-av' + (x.parentNode === last ? ' live ' + (faceM || (state.typing ? 'think' : ta && ta.value ? 'listen' : 'idle')) : '')
    })
  }
  function setTypingCaption(caption) {
    if (!state.typing) return
    var c = state.typing.querySelector('.lcochat-tcap')
    if (c && c.textContent !== caption) { c.textContent = caption; state.typing.setAttribute('aria-label', caption) }
  }
  // Our own local greeting, never sent to the server and never stored: the AI says so in its first words.
  function aiName() { return state.id && state.aiName || 'Selene' }
  var aiLines = []
  function aiSay(n, f) { aiLines.push([n, f]); n.textContent = f(aiName()) }
  function setAiName(n) { state.aiName = n; if (modeLine && !humanMode()) modeLine.textContent = aiName() + ', AI assistant'; aiLines.forEach(function (x) { x[0].textContent = x[1](aiName()) }) }
  function greet() {
    if (humanMode()) return   // the person path shows only the server's one ack line (owner 2026-10-20: no local line repeating it)
    var hi = row('us', '', ''); log.appendChild(hi)
    aiSay(hi.querySelector('.lcochat-m') || hi, function (n) { return "Hi, I'm " + (n ? n + ', ' : '') + "the AI assistant for The Local Cabinetry, here with Hannah's team to help with layouts and pricing." })
    var q = row('us', 'What are you planning: kitchen, vanity or closet?', '')
    log.appendChild(q)
    // The server never sends the first set: the widget offers the rooms itself, but only for a NEW conversation (a returning visitor sees the thread instead).
    if (!state.id) renderChips(q, [{ label: 'Kitchen', value: 'room:kitchen' }, { label: 'Vanity', value: 'room:vanity' }, { label: 'Closet', value: 'room:closet' }, { label: 'Not sure', value: 'room:unsure' }])
  }
  function resetLog() { auto.armed = !state.id; auto.upto = 0; auto.wait = false; state.lastAt = 0; state.seenRow = null; state.seenLabel = null; setTimeout(applyGate, 0); hideTyping(); state.maxUs = 0; state.seenSent = 0; state.needEmail = false; state.emailCard = null; if (mailBar) mailBar.editing = false; clearChips(); hotUpload(false); state.owedSince = 0; state.ackSeen = false; clearTimeout(state.emailTimer); state.emailAsked = false; state.sentOnce = false; log.textContent = ''; state.day = ''; greet(); if (photoB) setPhoto() }
  function setPhoto() { photoB.setAttribute('aria-disabled', state.id ? 'false' : 'true'); photoB.title = state.id ? 'Add a photo, plan or document' : 'Send a message first, then add files' }
  // Quick replies: optional `chips: [{label, value, swatch?}]` on OUR lines. Shown only under the LAST 'us' line; any newer line or a tap removes them.
  function clearChips() { if (state.chipsEl && state.chipsEl.parentNode) state.chipsEl.parentNode.removeChild(state.chipsEl); state.chipsEl = null; state.peekClose = null }
  function setChipsDisabled(on) { if (state.chipsEl) Array.prototype.forEach.call(state.chipsEl.querySelectorAll('button'), function (b) { b.disabled = !!on }) }
  function hotUpload(on) { if (!photoB) return; photoB.classList.toggle('hot', !!on); if (on) photoB.title = 'Add a photo, plan or sketch' }
  // The how-to-measure guide under our measure question (server field link: { label, url }; owner 2026-10-24, T-261024-13): a link button that stays, our own site only
  function renderGuide(r, link) {
    var url = String(link && link.url || ''), lbl = String(link && link.label || '').slice(0, 60)
    if (!/^https:\/\/thelocalcabinetry\.com\//.test(url) || !lbl) return
    var c = r.querySelector('.lcochat-c') || r
    var a = el('a', 'lcochat-guide', lbl); a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.setAttribute('data-track', 'chat-measure-guide')
    c.appendChild(a)
  }
  // A finish chip (it has `line`, the door line) shows the finish the same way /design does (web-portal CR finish-preview-other): its door picture in the chip (`img`, a signed link to
  // visit/file on this same host, the page allows img-src 'self' only; anything else is dropped and the colour dot stays), and a large preview card above the chips: the picture (or the
  // colour), the name, the line and its own Choose button. Hover or keyboard focus opens it; on touch the small magnifier beside the chip opens it (the chip stays one tap = the pick).
  function chipImg(ch) { var u = typeof ch.img === 'string' ? ch.img : ''; return OUR_FILE.test(u) ? u : '' }
  function renderChips(r, chips) {
    var c = r.querySelector('.lcochat-c'); if (!c) return
    var area = el('div', 'lcochat-qarea'), peek = null, pinned = false
    var box = el('div', 'lcochat-chips'); box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Quick replies')
    function pick(ch) { if (state.busy) return; closePeek(); setChipsDisabled(true); post({ text: ch.label.slice(0, 40), chip: ch.value.slice(0, 64) }) }
    function closePeek() { if (peek && peek.parentNode) peek.parentNode.removeChild(peek); peek = null; pinned = false; state.peekClose = null }
    function openPeek(ch, pin) {
      if (pinned && !pin) return
      closePeek(); pinned = !!pin
      var lbl = ch.label.slice(0, 40), u = chipImg(ch)
      var p = el('div', 'lcochat-qkp'); p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', lbl + ' preview')
      var im
      if (u) { im = el('img', 'lcochat-qkp-img'); im.src = u; im.alt = lbl + ' door sample' }
      else { im = el('span', 'lcochat-qkp-img'); im.setAttribute('aria-hidden', 'true'); if (/^#[0-9a-fA-F]{3,8}$/.test(String(ch.swatch || ''))) im.style.background = ch.swatch }
      p.appendChild(im)
      var tx = el('div', 'lcochat-qkp-tx'); tx.appendChild(el('b', '', lbl)); tx.appendChild(el('span', '', String(ch.line).slice(0, 60)))
      var go = el('button', 'lcochat-chip lcochat-qkp-go', 'Choose ' + lbl); go.type = 'button'; if (state.needEmail || state.busy) go.disabled = true
      go.addEventListener('click', function () { pick(ch) }); tx.appendChild(go); p.appendChild(tx)
      var x = el('button', 'lcochat-qkp-x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Close preview'); x.addEventListener('click', closePeek); p.appendChild(x)
      area.insertBefore(p, box); peek = p; state.peekClose = closePeek
    }
    chips.slice(0, 8).forEach(function (ch) {
      if (!ch || typeof ch.label !== 'string' || typeof ch.value !== 'string' || !ch.label || !ch.value) return
      var fin = typeof ch.line === 'string' && !!ch.line, u = chipImg(ch)
      var b = el('button', 'lcochat-chip'); b.type = 'button'
      var sw = null
      if (typeof ch.swatch === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(ch.swatch)) { sw = el('i', 'lcochat-sw'); sw.style.background = ch.swatch }
      if (u) {   // the picture replaces the dot; a picture that fails to load falls back to the dot
        var ci = el('img', 'lcochat-qki'); ci.src = u; ci.alt = ''; ci.loading = 'lazy'
        ci.addEventListener('error', function () { if (ci.parentNode) { if (sw) ci.parentNode.replaceChild(sw, ci); else ci.parentNode.removeChild(ci) } })
        b.appendChild(ci)
      } else if (sw) b.appendChild(sw)
      b.appendChild(document.createTextNode(ch.label.slice(0, 40)))
      if (state.needEmail) b.disabled = true   // chips that arrive while the mandatory email card is open wait for it too
      b.addEventListener('click', function () { pick(ch) })
      if (!fin) { box.appendChild(b); return }
      b.addEventListener('mouseenter', function () { openPeek(ch, false) })
      b.addEventListener('focus', function () { if (lastPtr === 'key') openPeek(ch, false) })
      var w = el('span', 'lcochat-qkw'); w.appendChild(b)
      var z = el('button', 'lcochat-qkz'); z.type = 'button'; z.setAttribute('aria-label', 'Preview ' + ch.label.slice(0, 40)); z.setAttribute('data-track', 'chat-finish-preview')
      z.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3M11 8v6M8 11h6"/></svg>'
      if (state.needEmail) z.disabled = true
      z.addEventListener('click', function () { openPeek(ch, true) })
      w.appendChild(z); box.appendChild(w)
    })
    if (!box.childNodes.length) return
    area.addEventListener('mouseleave', function () { if (!pinned) closePeek() })
    area.appendChild(box); c.appendChild(area); state.chipsEl = area
  }
  function addMsg(m) {
    if (state.seen[m.seq]) return
    state.seen[m.seq] = 1
    var from = m.from === 'us' ? 'us' : 'you'
    // Canned server lines are never drawn, flagged ack:true or not (stopgap by text until the server stops sending them).
    var CANNED = /^\s*(Hi, thanks for writing\.|Got it, one moment|Thanks, one moment|On it, one moment|Still on it:)/i
    var isAck = from === 'us' && (m.ack === true || CANNED.test(String(m.text || '')))
    if (isAck) {   // owner: no canned 'got it / one moment' bubble. The line counts as received but is never drawn; the typing dots carry the wait.
      state.last = Math.max(state.last, m.seq); state.maxUs = Math.max(state.maxUs || 0, m.seq)
      return
    }
    var at = m.at || m.ts || m.time || m.created_at || m.created
    var pop = from === 'us' && auto.armed && !state.open && m.seq > auto.upto
    state.lastAt = Math.max(state.lastAt || 0, toDate(at).getTime())
    state.last = Math.max(state.last, m.seq)
    if (from === 'us') state.maxUs = Math.max(state.maxUs || 0, m.seq)
    // A scripted reply (the guided start's next question, with chips) that the server wrote the same second as the tap: the typing line shows for a moment first, so it reads like a
    // person answering, not a form (owner 2026-10-24, T-261024-10). Only for a fresh one (under 15 s old); history draws at once. Lines behind it wait their turn (order kept).
    // Since 2026-11-18 every fresh line of OUR side that is not a person's (the AI's replies and the fixed acknowledgements too) gets the same pause (owner: "it's too fast,
    // so unnatural; even a fixed message should have a slight delay" after "Got it, I'll get that in! ..." came the same instant as his line). A teammate's line (human mode)
    // already had real typing dots and comes as it is; history (over 15 s old) draws at once.
    var person = m.human === true || m.by === 'human' || m.team === true
    var scripted = from === 'us' && !person && Date.now() - toDate(at).getTime() < 15000
    if (scripted || state.drawQ) {
      // 1.2 to 2.5 s by its length, with a little jitter so it is never the same each time (owner 2026-11-14: "have some slight delay even though it's a fixed question")
      // 1.2 to 3 s for any of our lines (owner 2026-11-18), the same length-and-jitter rule
      var wait = scripted ? Math.max(1200, Math.min(3000, 1150 + String(m.text || '').length * 14 + Math.round(Math.random() * 450 - 150))) : 0
      if (scripted && !state.typing) showTyping(T.typingUs)
      state.drawQ = (state.drawQ || Promise.resolve()).then(function () { return new Promise(function (ok) { setTimeout(ok, wait) }) }).then(function () { drawMsg(m, from, at, pop) })
      var mine = state.drawQ; mine.then(function () { if (state.drawQ === mine) state.drawQ = null })
      return
    }
    drawMsg(m, from, at, pop)
  }
  function drawMsg(m, from, at, pop) {
    clearChips(); hotUpload(false)
    if (from === 'us' && m.holding !== true) { hideTyping(); state.owedSince = 0 }
    daySep(toDate(at))
    var r = row(from, String(m.text || ''), stamp(at), m.photos, m.human === true || m.by === 'human' || m.team === true, m.name, Array.isArray(m.files) ? m.files : null)   // team: the server's human-mode line, the team's avatar (never the AI's)
    if (from === 'you') r.setAttribute('data-seq', String(m.seq))
    var nearEnd = log.scrollHeight - log.scrollTop - log.clientHeight < 160   // measured before the line goes in: a tall line (picture chips) still follows the reader down
    if (state.typing) log.insertBefore(r, state.typing); else log.appendChild(r)
    var drew = from === 'us' && (m.files || []).some(function (f) { return /^image\//.test(f.type || '') })
    if (from === 'us' && Date.now() - toDate(at).getTime() < 15000) face(drew ? 'done' : 'talk', drew ? 3000 : 2000); else face()
    state.lastFrom = from
    if (from === 'us') { if (Array.isArray(m.chips) && m.chips.length) renderChips(r, m.chips); if (m.upload === true) hotUpload(true); if (m.link) renderGuide(r, m.link) }
    if (nearEnd) scrollDown()
    if (pop) autoOpen(m.seq)
  }
  function modalUp() { return !!bfp || !!(cat && !cat.hidden && !catBar) }
  function autoOpen(seq) {
    auto.upto = Math.max(auto.upto, seq || 0)
    if (state.open) return
    if (modalUp()) { auto.wait = true; return }
    open(true)
  }
  function autoResume() {
    if (!auto.wait) return
    auto.wait = false
    setTimeout(function () { if (!state.open && !modalUp()) open(true) }, 400)
  }
  // GET visit/messages carries read_seq = the highest VISITOR seq our side has read (the system picked it up, or a person did). Under that line a small 'Seen'.
  function applyRead(n) {
    n = Number(n) || 0
    if (!n) return
    var best = null
    Array.prototype.forEach.call(log.querySelectorAll('.lcochat-r.you[data-seq]'), function (r) { if (Number(r.getAttribute('data-seq')) <= n) best = r })
    if (!best || state.seenRow === best) return
    if (state.seenLabel && state.seenLabel.parentNode) state.seenLabel.parentNode.removeChild(state.seenLabel)
    var c = best.querySelector('.lcochat-c'); if (!c) return
    state.seenLabel = el('span', 'lcochat-seenl', T.seen); state.seenRow = best; c.appendChild(state.seenLabel)
  }
  // A reply that arrived while the panel was closed: a gold dot on the button, and the label says so (screen readers)
  function setUnread(on) {
    if (!btn) return
    var d = btn.querySelector('.lcochat-unread')
    if (on && !d) { d = el('i', 'lcochat-unread'); d.setAttribute('aria-hidden', 'true'); btn.appendChild(d) }
    if (!on && d) d.parentNode.removeChild(d)
    btn.setAttribute('aria-label', on ? label + ', ' + T.unread : label)
    if (on) showBtn()
  }
  function scrollDown() { log.scrollTop = log.scrollHeight; state.stick = true; setDown(false) }
  function setDown(on) { if (!downB) return; downB.hidden = !on; log.classList.toggle('has-down', !!on) }
  function grow() { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 140) + 'px' }

  // 'after_chip' mode only (switch in the server config): after the first chip step a mandatory email card sits in the thread; chips and the box wait for it.
  // It used to be a card in the thread with an arrow button, which read like typing the address as a chat message (owner 2026-11-18: "it doesn't make sense"); now it is the
  // email line under the header, opened for editing, with nothing to cancel to.
  function emailCard(force) {
    if (!state.id || state.needEmail || (state.email && !force)) return
    state.needEmail = true; setChipsDisabled(true)
    mailEdit(true)
  }
  // The visitor's email under the header once it is known: "If you miss our reply, we'll remind you at <address> · Edit". The whole address, as typed: it is
  // the visitor's own, on the visitor's own screen, and a typo has to be visible to be caught.
  var mailBar
  function paintMail() {
    if (!mailBar || mailBar.editing) return
    var show = !!state.email && !picking() && !panel.classList.contains('gating')
    mailBar.hidden = !show; mailBar.className = 'lcochat-mail'
    if (!show) return
    mailBar.textContent = ''
    var t = el('span', 'lcochat-mail-t'); t.appendChild(document.createTextNode('If you miss our reply, we’ll remind you at ')); t.appendChild(el('b', '', state.email))
    var e = el('button', 'lcochat-mail-e', 'Edit'); e.type = 'button'; e.setAttribute('aria-label', 'Edit your email ' + state.email); e.setAttribute('data-track', 'chat-email-edit')
    e.addEventListener('click', function () { mailEdit(false) })
    mailBar.appendChild(t); mailBar.appendChild(e)
  }
  function mailClose() { if (!mailBar) return; mailBar.editing = false; paintMail() }
  // need: the server has no usable address for this chat yet (chips and the box wait for it; no Cancel)
  function mailEdit(need) {
    if (!mailBar) return
    mailBar.editing = true; mailBar.hidden = false; mailBar.className = 'lcochat-mail editing'; mailBar.textContent = ''
    var f = el('form', 'lcochat-mail-f'); f.noValidate = true
    var inp = el('input'); emailAttrs(inp); inp.id = 'lcochat-mail-in'; inp.placeholder = 'you@example.com'; inp.value = state.email || ''; keepInView(inp)
    var lab = el('label', 'lcochat-mail-l', need ? (state.email ? 'Please check your email, so we can send our reply' : ASK_EMAIL) : 'Your email'); lab.htmlFor = inp.id
    var row = el('div', 'lcochat-mail-row'); row.appendChild(inp)
    var save = el('button', 'lcochat-mail-s', 'Save'); save.type = 'submit'; save.setAttribute('data-track', 'chat-email-save'); row.appendChild(save)
    if (!need) { var cancel = el('button', 'lcochat-mail-c', 'Cancel'); cancel.type = 'button'; cancel.addEventListener('click', function () { mailClose(); if (lastPtr !== 'touch') ta.focus() }); row.appendChild(cancel) }
    var slot = el('div', 'lcochat-mail-slot'), msg = el('div', 'lcochat-mail-msg'); msg.setAttribute('role', 'status'); msg.setAttribute('aria-live', 'polite')
    slot.appendChild(msg); slot.appendChild(el('div', 'lcochat-mail-note', EMAIL_NOTE))
    f.appendChild(lab); f.appendChild(row); f.appendChild(slot); mailBar.appendChild(f)
    var sending = false
    function done(v) { setEmail(v); state.needEmail = false; setChipsDisabled(false); mailClose() }
    f.addEventListener('submit', function (e) {
      e.preventDefault()
      if (sending) return
      var v = inp.value.trim().toLowerCase()
      if (!validEmail(v)) { msg.textContent = 'Please enter a valid email address.'; inp.setAttribute('aria-invalid', 'true'); return }
      inp.removeAttribute('aria-invalid')
      if (!state.id || (v === state.email && !need)) { done(v); return }   // no chat yet: it goes with the first message
      sending = true; busy(save, true); msg.textContent = ''
      // replace: the visitor corrects their own address (the server keeps a verified one; see the PR notes for the ops side)
      fetch(API + 'email', { method: 'POST', headers: headers({ 'content-type': 'application/json' }), body: JSON.stringify({ email: v, replace: true }), cache: 'no-store' })
        .then(function (res) { return res.json().catch(function () { return {} }).then(function (j) { return { s: res.status, j: j } }) })
        .then(function (x) {
          sending = false; busy(save, false)
          if (x.s === 200) { done(v); poll(); return }
          msg.textContent = x.s === 429 ? 'Please try again in a minute.' : (x.j && typeof x.j.message === 'string' && x.j.message) || 'That did not save. Please try again.'
        }).catch(function () { sending = false; busy(save, false); msg.textContent = 'That did not save. Please try again.' })
    })
    // a tap on Edit is the visitor asking to type: the keyboard comes up (a server ask does not pop it on a phone)
    if (state.open && (!need || lastPtr !== 'touch')) { try { inp.focus({ preventScroll: true }) } catch (e) { /* ignore */ } }
  }

  // Tell the server which of our lines the visitor has actually had in front of them: panel open AND tab visible, highest seq rendered.
  function maybeSeen() {
    if (!state.id || !state.open || document.hidden || state.maxUs <= state.seenSent) return
    var q = state.maxUs; state.seenSent = q
    fetch(API + 'seen', { method: 'POST', headers: headers({ 'content-type': 'application/json' }), body: JSON.stringify({ seq: q }), cache: 'no-store' }).catch(function () { /* the reminder just stays possible */ })
  }
  // While a reply is owed: every 2 s for 30 s after the visitor's line, then 4 s (to 2 min), then 10 s. Otherwise the calm idle schedule.
  function nextDelay() {
    if (state.longPoll) return 250   // the server holds the request until something changes (wait=25): ask again right away
    if (!state.open) return document.hidden ? 15000 : 5000   // panel closed: only while a reply is owed (see poll)
    if (humanMode()) return 2000   // a person may answer at any moment: look every 2 s while the panel is open
    if (state.owedSince) { var age = Date.now() - state.owedSince; return age < 30000 ? 2000 : age < 120000 ? 4000 : 10000 }
    var idle = Date.now() - state.idleSince
    return idle < 120000 ? 4000 : idle < 600000 ? 8000 : 15000
  }
  // one answer of the server (the poll's or the stream's: the same shape) drawn into the panel
  function applyAnswer(j) {
    showErr('')
    if (j.mode === 'human' || j.mode === 'ai') applyMode(j.mode)
    if (j.ai_name) setAiName('Selene')
    var fresh = (j.messages || []).length
    var usBefore = state.maxUs || 0
    ;(j.messages || []).forEach(addMsg)
    if (!state.open && auto.armed && (state.maxUs || 0) > usBefore) setUnread(true)
    auto.armed = true; auto.probe = false
    if (j.need_email === true && state.emailMode !== 'off') emailCard(true)   // this conversation has no email yet (begun before the step): ask in the thread, under its lines
    applyRead(j.read_seq)
    // the real step while a reply is owed (server `working`: reading, checking your sizes, drawing, rendering the 3D view …; owner 2026-10-24, T-261024-11) is the typing line's words
    var step = j.working && typeof j.working.text === 'string' ? j.working.text.slice(0, 80) : ''
    var cap = j.typing_name ? String(j.typing_name).slice(0, 30) + ' ' + T.typing : (step || T.typingUs)
    if ((j.typing === true || step) && !state.humanTyping) showTyping(cap, !!j.typing_name)
    else if ((j.typing === true || step) && state.typing && !state.drawQ) setTypingCaption(cap)
    else if (j.typing !== true && !step && state.humanTyping && !state.drawQ) hideTyping()   // a scripted reply still pausing keeps its typing line
    maybeSeen()
    if (fresh) { state.idleSince = Date.now(); scrollDown() }
  }
  function forget() { // the server does not know this conversation (any more): start clean on the next message
    liveStop(); state.id = null; state.last = 0; state.seen = {}; state.lastFrom = ''; remember(); resetLog()
  }
  // The live stream (owner 2026-11-14: "realtime trigger and interaction instead of check every N seconds"; ops repo web-portal realtime-chat). GET visit/stream pushes the visit/messages
  // answer whenever the conversation changes: our reply the moment it is released, the typing dots the moment a teammate starts. Read with fetch, because EventSource cannot send the
  // x-lco-visit header and the conversation id never goes in a URL (the URL carries only the last seq). The server closes it every 5 minutes and we reopen it with Last-Event-ID, so nothing
  // is lost or shown twice. Open while the panel is open or a reply is owed, as the poll was. The poll below runs only when there is no stream: config says stream false (an older server,
  // or VISIT_STREAM=off), the browser cannot read a stream, or it failed three times in a minute.
  var live = { ctl: null, fails: [], off: false }
  function liveStop() { var c = live.ctl; live.ctl = null; if (c) { try { c.abort() } catch (e) { /* gone */ } } }
  function liveFail() { var now = Date.now(); live.fails = live.fails.filter(function (x) { return now - x < 60000 }); live.fails.push(now); if (live.fails.length >= 3) live.off = true }
  function liveOpen() {
    if (!state.stream || live.off || typeof ReadableStream === 'undefined' || typeof TextDecoder === 'undefined' || typeof AbortController === 'undefined') return false
    if (live.ctl) return true
    var ctl = new AbortController(), id = state.id, ended = '', gotAny = false, done = false
    live.ctl = ctl
    function mine() { return live.ctl === ctl && state.id === id }
    function block(raw) {
      var ev = '', data = ''
      raw.split('\n').forEach(function (ln) { if (ln.indexOf('event:') === 0) ev = ln.slice(6).trim(); else if (ln.indexOf('data:') === 0) data += ln.slice(5).trim() })
      gotAny = true
      if (ev === 'chat' && data) { try { applyAnswer(JSON.parse(data)) } catch (e) { /* one bad block: the next one carries the state again */ } }
      else if (ev === 'end') ended = data
      // nothing owed and the conversation quiet (or the tab hidden): stop until it opens, as the poll does
      if (!listening()) { done = true; liveStop() }
    }
    fetch(API + 'stream?after=' + state.last, { headers: headers({ accept: 'text/event-stream', 'last-event-id': String(state.last) }), cache: 'no-store', signal: ctl.signal }).then(function (r) {
      if (r.status === 404 || r.status === 400) {
        return r.json().catch(function () { return null }).then(function (j0) {
          if (j0 && j0.error === 'unknown_conversation') { done = true; if (live.ctl === ctl) live.ctl = null; forget(); return }
          live.off = true; throw new Error('stream off')
        })
      }
      if (r.status === 429) live.fails = [Date.now(), Date.now()]
      if (!r.ok || !r.body) throw new Error('stream ' + r.status)
      var rd = r.body.getReader(), dec = new TextDecoder(), buf = ''
      function pump() {
        return rd.read().then(function (x) {
          if (x.done || !mine()) return
          buf += dec.decode(x.value, { stream: true })
          var i
          while ((i = buf.indexOf('\n\n')) >= 0 && !done && mine()) { var raw = buf.slice(0, i); buf = buf.slice(i + 2); block(raw) }
          if (done || !mine()) return
          return pump()
        })
      }
      return pump()
    }).catch(function () { if (!ctl.signal.aborted) liveFail() }).then(function () {
      if (done || live.ctl !== ctl) return
      live.ctl = null
      if (ended.indexOf('unknown_conversation') >= 0) { forget(); return }
      if (!gotAny && !ended) liveFail()
      // reopen at once after the server's 5-minute close, after 30 s when a newer tab of this chat took the place, after a short pause on a failure (the poll once it is off)
      clearTimeout(state.timer); state.timer = setTimeout(poll, ended.indexOf('replaced') >= 0 ? 30000 : live.off ? 0 : live.fails.length ? 2000 * live.fails.length : 300)
    })
    return true
  }
  function poll() {
    clearTimeout(state.timer)
    if (!state.id) { liveStop(); return }
    // panel open: always; panel closed: while a reply is owed, or on a visible tab for 30 minutes after the newest line, so a new reply still arrives and opens the box (#6437)
    if (!listening() && !auto.probe) { liveStop(); return }
    if (liveOpen()) return
    fetch(API + 'messages?after=' + state.last + (state.longPoll ? '&wait=25' : ''), { headers: headers(), cache: 'no-store' }).then(function (r) {
      if (r.status === 404 || r.status === 400) { forget(); return null }
      if (r.status === 429) { state.timer = setTimeout(poll, 30000); return null }
      if (r.status === 503) { fallback(); return null }
      if (!r.ok) throw new Error('x')
      return r.json()
    }).then(function (j) {
      if (!j) return
      applyAnswer(j)
      if (!listening()) return
      state.timer = setTimeout(poll, nextDelay())
    }).catch(function () { state.timer = setTimeout(poll, 15000) })
  }

  function send() {
    if (state.busy) return
    if (state.needEmail) { showErr('Please add your email above first, so we can send you our reply.'); return }
    var text = ta.value.trim()
    if (!text && !state.files.length) return
    if (text.length > MAX_TEXT) { showErr('That is a bit long. Please keep it under ' + MAX_TEXT + ' characters.'); return }
    post({ text: text, files: state.files.map(function (f) { return f.id }) })
  }
  function rid() { var a = new Uint8Array(8); try { crypto.getRandomValues(a) } catch (e) { for (var i = 0; i < 8; i++) a[i] = Math.floor(Math.random() * 256) } return Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2) }).join('') }
  // o = { text, files? } for typed lines; { text: <chip label>, chip: <chip value> } for a tap on a quick reply
  function post(o) {
    if (state.busy) return
    if (state.needEmail) { showErr('Please add your email above first, so we can send you our reply.'); return }
    state.busy = true; sendB.disabled = true; showErr('')
    var body = { text: o.text }
    var firstOfConversation = !state.id
    if (firstOfConversation && state.email) body.email = state.email
    if (firstOfConversation) { var tz = visitorTz(); if (tz) body.tz = tz }   // sets the quiet hours of the reminder
    if (o.files && o.files.length) body.file_ids = o.files
    if (o.chip) { body.chip = o.chip; body.client_id = 'chip-' + rid() }
    if (firstOfConversation && state.route) body.route = state.route
    if (firstOfConversation) { try { var sv = window.__tlcSrc && window.__tlcSrc(); if (sv) body.src = sv } catch (e) {} }
    fetch(API + 'message', { method: 'POST', headers: headers({ 'content-type': 'application/json' }), body: JSON.stringify(body), cache: 'no-store' }).then(function (r) {
      return r.json().catch(function () { return {} }).then(function (j) { return { s: r.status, j: j } })
    }).then(function (x) {
      state.busy = false; sendB.disabled = false
      if (!(x.s === 200 && x.j && x.j.ok)) setChipsDisabled(false)
      if (x.s === 200 && x.j && x.j.ok) {
        if (x.j.conversation) { state.id = x.j.conversation; remember(); setPhoto() }
        if (!o.chip) { ta.value = ''; grow(); state.files = []; paintChips() }
        clearChips(); hotUpload(false); state.idleSince = Date.now()
        if (x.j.mode === 'human' || x.j.mode === 'ai') applyMode(x.j.mode)
        state.owedSince = Date.now()   // no dots here: they come only when the server says a reply is being written
        state.sentOnce = true
        if (firstOfConversation && state.emailMode === 'after_chip' && !state.email) emailCard()
        else if (x.j.need_email === true && state.emailMode !== 'off') emailCard(true)
        poll()
        return
      }
      if (x.s === 404 && state.id) { state.id = null; state.last = 0; state.seen = {}; state.lastFrom = ''; remember(); resetLog(); showErr('That chat had ended. Please send your message again.'); return }
      if (x.s === 429) return showErr('Please slow down a little and try again in a minute.')
      if (x.s === 413) return showErr('That message is too long.')
      if (x.s === 400 && x.j && (x.j.error === 'email_required' || /email/i.test(String(x.j.message || '')))) { state.email = ''; storeEmail(''); applyGate(String(x.j.message)); return }
      if (x.s === 503 || x.s === 403 || x.s === 404) return fallback()
      showErr((x.j && x.j.message) || 'Sorry, that did not send. Please try again.')
    }).catch(function () { state.busy = false; sendB.disabled = false; setChipsDisabled(false); fallback('We could not reach the server. Please try again, or open the full design tool.') })
  }

  function paintChips() {
    chips.textContent = ''
    state.files.forEach(function (f, i) {
      var c = el('button', 'lcochat-mini alt', f.name + (f.size ? ' · ' + fileSize(f.size) : '') + '  ×')
      c.type = 'button'
      c.setAttribute('aria-label', 'Remove file ' + f.name)
      c.addEventListener('click', function () { state.files.splice(i, 1); paintChips() })
      chips.appendChild(c)
    })
  }
  function allowed(f) {
    var n = String(f.name || '').toLowerCase(), t = String(f.type || '').toLowerCase()
    return upAccept.split(',').some(function (a) { a = a.trim().toLowerCase(); return a && (a.charAt(0) === '.' ? n.slice(-a.length) === a : a === t) })
  }
  function kindsText() { return upAccept === OLD_ACCEPT ? 'photos (JPEG, PNG, WebP or HEIC)' : 'photos, PDF, DWG / DXF drawings, Word, Excel or CSV files' }
  function upload(f) {
    showErr('')
    fetch(API + 'file', { method: 'POST', headers: headers({ 'x-file-name': encodeURIComponent(f.name.slice(0, 80)), 'content-type': 'application/octet-stream' }), body: f, cache: 'no-store' })
      .then(function (r) { return r.json().catch(function () { return {} }).then(function (j) { return { s: r.status, j: j } }) })
      .then(function (x) {
        if (x.s === 200 && x.j.file_id) { state.files.push({ id: x.j.file_id, name: String(x.j.name || f.name).slice(0, 40), size: Number(x.j.size) || f.size }); paintChips(); hotUpload(false); return }
        showErr(x.s === 415 ? ((x.j && x.j.message) || 'That file type is not accepted. Please send ' + kindsText() + '.') : x.s === 413 ? 'That file is too big (' + Math.round(upMax / 1048576) + ' MB at most).' : x.s === 429 ? 'Too many files for now. Please try again later.' : 'That file did not upload. Please try again.')
      }).catch(function () { showErr('That file did not upload. Please try again.') })
  }
  function pickPhoto() {
    var list = Array.prototype.slice.call(photoIn.files || [])
    photoIn.value = ''
    if (!list.length || !state.id) return
    for (var i = 0; i < list.length; i++) {
      var f = list[i]
      if (!allowed(f)) return showErr(f.name + ': that file type is not accepted. Please send ' + kindsText() + '. Programs and zip files are not accepted.')
      if (f.size > upMax) return showErr(f.name + ' is over ' + Math.round(upMax / 1048576) + ' MB. Please choose a smaller one.')
    }
    if (state.files.length + list.length > 3) return showErr('Three files at most in one message.')
    list.forEach(upload)
  }

  // 'Online' only while the server says chat is on (GET visit/config -> { enabled }, the same switch that makes every send answer 503).
  // Read when the panel opens, not on page load; no id, no body, nothing about the visitor. If the read fails the header is left as it is.
  function checkOnline() {
    if (checked && Date.now() - checked < 60000) return
    checked = Date.now()
    fetch(API + 'config', { headers: { 'x-lco-design': '1' }, cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null }).then(function (j) {
      if (j) {   // the email step is switched from the server: email_gate 'first' | 'after_chip' | 'off', or the older email_required true | false
        var g = j.email_gate
        state.longPoll = j.long_poll === true   // the server holds GET visit/messages?wait=25 until a new line or state change
        var hadStream = state.stream; state.stream = j.stream === true   // GET visit/stream is served: the chat is pushed (the poll only when it is not)
        if (state.stream && !hadStream && state.id && listening()) poll()
        if (j.limits && typeof j.limits.accept === 'string' && j.limits.accept) { upAccept = j.limits.accept; upMax = Number(j.limits.file_bytes) || upMax; if (photoIn) photoIn.accept = upAccept }
        if (g === 'first' || g === 'after_chip' || g === 'off') state.emailMode = g
        else if (j.email_required === false) state.emailMode = 'off'
        else if (j.email_required === true) state.emailMode = 'first'
        applyGate()
      }
      if (!j || typeof j.enabled !== 'boolean') return
      dot.className = 'lcochat-dot' + (j.enabled ? '' : ' off'); stText.textContent = j.enabled ? 'Online' : 'Away: leave a message in the design tool'
    }).catch(function () { /* keep the header as it is */ })
  }
  // Catalog popup: once per browser, about 15 s after the page loads, never while the chat panel is open. No email, no request:
  // it is a link to a file on this site. Closes with the x, Escape or a click outside; the 'seen' flag is set when it is shown.
  // Phones (620 px and under): never over the page on load; a small banner (no overlay, no focus move) after the visitor scrolls.
  var cat, catFrom, catBar = false
  function catArm() {
    try { catBar = window.matchMedia('(max-width:620px)').matches } catch (e) { catBar = false }
    if (!catBar) { setTimeout(catShow, 5000); return }   // a welcome, so early (was 15 s for the catalog-only popup)
    setTimeout(function () {
      function onScroll() { if (window.scrollY < window.innerHeight / 2) return; window.removeEventListener('scroll', onScroll); catShow() }
      window.addEventListener('scroll', onScroll, { passive: true })
    }, 15000)
  }
  // The top announcement bar (owner 2026-10-24, T-261024-23: "both a welcome banner on first visit and a top announcement bar"): on every page until closed (then never again in
  // this browser). Our own words and link only; the recent-sales strip (T-261024-22) joins it only with real orders, after the owner's yes.
  // 2026-10-25 (owner, T-261025-20): the membership offer. A free first month of the membership (ops lib/membership.ts plan free-month: $0, 1 month, the same 10% as the yearly
  // plan, goods only, freight never discounted; once per customer who was never a member, nothing charged after it). The link opens the membership form with the claim set
  // (memberOffer below); the form's product_id carries it to ops, which shows an "Offer:" line on the application.
  var ANN = { text: 'Get your first month of membership free: early access to our private 10% off sales.', link: 'Claim it', href: '/member/annual/?offer=free-month' }
  var OFFER_PRODUCT = 'Member application: free first month'
  // /member/annual/?offer=free-month: the membership form becomes the free-month claim (the hidden product_id, a note above the form, the button's words)
  function memberOffer() {
    if (!/^\/member\/annual\/?$/.test(location.pathname)) return
    var q = ''; try { q = new URLSearchParams(location.search).get('offer') || '' } catch (e) { return }
    if (q !== 'free-month') return
    var f = document.querySelector('form.member-form'); if (!f) return
    var pid = f.querySelector('input[name="product_id"]'); if (!pid) return
    pid.value = OFFER_PRODUCT
    var b = f.querySelector('button[type="submit"]'); if (b) b.textContent = 'Claim my free month'
    var note = el('p', 'lcooffer', 'Your first month of membership is free: 10% off your orders for that month. Nothing is charged. After the month you can join for $240 a year, or stop.')
    f.parentNode.insertBefore(note, f)
    setTimeout(function () { try { note.scrollIntoView({ block: 'center' }) } catch (e) { /* ignore */ } }, 300)
  }
  // Black Friday 2026 (owner 2026-10-31): "plan your kitchen in advance, get 15-20% off your order". Friday 2026-11-27. The bar takes the top place until 2026-11-27 (the sale is that day only, owner 2026-10-31) (the visitor's
  // calendar day, inclusive); from 2026-12-01 the membership bar comes back. Fixed 10% off (owner 2026-10-31: "make it 10% instead", "fixed"; replaced the 15% / 20% tiers); the bar links the terms on /black-friday/.
  // Last chance (owner 2026-11-28, #181): the bar in red, "ends <day>" from BF.until (the BF2026 promotions row's last day, America/Chicago), and the bar and the popup
  // end at the same instant, the end of that day in US Central, for every visitor.
  var BF = { until: '2026-11-30', lead: 'Last chance:', link: 'Plan my kitchen →', href: '/design', details: 'Details', detailsHref: '/black-friday/' }
  BF.ends = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+BF.until.slice(5, 7) - 1] + ' ' + (+BF.until.slice(8, 10))
  BF.text = 'Black Friday 10% off your cabinets ends ' + BF.ends + '.'
  var BF_END = Date.parse(BF.until + 'T23:59:59.999-06:00')
  function bfActive() { return Date.now() <= BF_END }
  function annShow() {
    var bf = bfActive(), key = bf ? BF_KEY : ANN_KEY
    // the Black Friday bar shows on every new visit (owner 2026-11-14: "show more frequently"): closing it hides it for this visit only
    // (sessionStorage); the membership bar shows on one day, then rests MEMBER_GAP_DAYS (owner 2026-12-02: "shouldn't always be displayed … like half a month"); closing it rests it from that day
    var store = function () { try { return bf ? sessionStorage : localStorage } catch (e) { return null } }()
    var today = localDay(), seen = null
    try { if (!store) return; seen = store.getItem(key) } catch (e) { return }
    if (bf) { if (seen) return }
    else if (seen) {
      var was = null; try { was = JSON.parse(seen) } catch (e) { was = null }
      var day = was && typeof was === "object" && was.day ? was.day : today
      if (!was || typeof was !== "object") { try { store.setItem(key, JSON.stringify({ day: today, closed: true })) } catch (e) { /* ignore */ } return }
      var gap = Math.round((Date.parse(today) - Date.parse(day)) / 864e5)
      if (gap < MEMBER_GAP_DAYS && (day !== today || was.closed)) return
      if (gap >= MEMBER_GAP_DAYS) { try { store.setItem(key, JSON.stringify({ day: today })) } catch (e) { /* ignore */ } }
    } else { try { store.setItem(key, JSON.stringify({ day: today })) } catch (e) { /* ignore */ } }
    if (document.querySelector('.lcoann')) return
    var bar = el('div', 'lcoann' + (bf ? ' bfbar' : '')); bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', 'Announcement')
    var said = el('span', '', bf ? '' : ANN.text)
    if (bf) { said.appendChild(el('b', '', BF.lead)); said.appendChild(document.createTextNode(' ' + BF.text)) }
    bar.appendChild(said)
    var a = el('a', '', bf ? BF.link : ANN.link); a.href = bf ? BF.href : ANN.href; a.setAttribute('data-track', bf ? 'announce-bf' : 'announce-member')
    bar.appendChild(a)
    if (bf) { var dt = el('a', 'bfd', BF.details); dt.href = BF.detailsHref; dt.setAttribute('data-track', 'announce-bf-details'); bar.appendChild(dt) }
    var x = el('button', 'lcoann-x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Close the announcement')
    x.addEventListener('click', function () { bar.hidden = true; try { store.setItem(key, bf ? '1' : JSON.stringify({ day: localDay(), closed: true })) } catch (e) { /* ignore */ } })
    bar.appendChild(x)
    document.body.insertBefore(bar, document.body.firstChild)
  }
  // Free shipping (owner 2026-11-07: "yes add free shipping banner"; 2026-11-18: "Free shipping is a voucher and is not allowed to be applied together with another
  // voucher like Black Friday, and max free shipping is $500"): the bar just names the voucher (owner 2026-11-18: "remove this text… that is marketing"); the full terms (over $5,000, up to $500, not combined) are on /policies/#free-shipping.
  function fsShow() {
    try { if (localStorage.getItem(FS_KEY)) return } catch (e) { return }
    if (document.querySelector('.fsbar')) return
    var bar = el('div', 'fsbar'); bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', 'Free shipping')
    bar.appendChild(el('b', '', 'Free shipping voucher'))
    var a = el('a', '', 'Details'); a.href = '/policies/#free-shipping'; a.setAttribute('aria-label', 'Free shipping details'); a.setAttribute('data-track', 'announce-free-shipping'); bar.appendChild(a)
    var x = el('button', 'lcoann-x', '\u00d7'); x.type = 'button'; x.setAttribute('aria-label', 'Close the free shipping bar')
    x.addEventListener('click', function () { bar.hidden = true; try { localStorage.setItem(FS_KEY, '1') } catch (e) { /* ignore */ } })
    bar.appendChild(x)
    var top = document.querySelector('div[role=region][aria-label=Announcement]')
    if (top && top.parentNode === document.body) document.body.insertBefore(bar, top.nextSibling); else document.body.insertBefore(bar, document.body.firstChild)
  }
  // ---- Lead forms (owner 2026-11-17): the Black Friday popup and the contact band before the footer. Both post to OUR /api/inquiry (the ops server,
  // services/conversations/channels/web/web-inquiry.ts inquiryOf) as FormData, like the /contact form: name, email, phone (optional), message (optional), product_id.
  // Never company or business_type, and product_id never says "member" (either turns the post into a membership application). Each post becomes a form thread
  // the web desk answers by email. action="/api/inquiry" so t.js adds the first-touch src field on submit. No honeypot: the /contact form has none.
  var INQUIRY = '/api/inquiry', PRIVACY = '/policies#privacy', INFO_MAIL = 'info@thelocalcabinetry.com'
  var INQ_PHONE_RE = /^[0-9+()\-.\s#xXextEXT]+$/   // the server's rule (web-inquiry.ts inquiryOf)
  function isContactPage() { return /^\/contact\/?$/.test(location.pathname) }
  // the form / popup funnel (owner 2026-11-18): t.js counts how the popup and these forms are used (names and length buckets only, never what is typed) and
  // defines window.__tlcForm only when it may (not under Do-Not-Track / GPC, only on the site itself). Looked up at call time: a missing t.js costs nothing.
  function tlcForm(k, o) { try { if (window.__tlcForm) window.__tlcForm(k, o) } catch (e) { /* never break a form */ } }
  function lcoField(form, label, name, type, opt) {
    var l = el('label', 'lcof-l'); l.appendChild(document.createTextNode(label))
    if (opt) { l.appendChild(document.createTextNode(' ')); l.appendChild(el('span', 'lcof-opt', '(optional)')) }
    var i = el(type === 'textarea' ? 'textarea' : 'input'); i.name = name
    if (type !== 'textarea') i.type = type
    if (type === 'email') { emailAttrs(i); if (state.email) i.value = state.email }   // the visitor's one address, already known: filled in (owner 2026-11-18)
    else if (type === 'tel') { i.autocomplete = 'tel'; i.maxLength = 40 }
    else if (name === 'name') { i.autocomplete = 'name'; i.maxLength = 80 }
    else if (type === 'textarea') { i.rows = 3; i.maxLength = 2000 }
    if (!opt) i.required = true
    if (type !== 'textarea') keepInView(i)
    l.appendChild(i); form.appendChild(l)
    return i
  }
  // the visitor's mistakes in plain words, before anything is sent; returns the first bad field or null
  function lcoCheck(form, msg) {
    var bad = null, say = ''
    function mark(n, ok, words) { if (!n) return; n.setAttribute('aria-invalid', ok ? 'false' : 'true'); if (!ok) tlcForm('invalid', { form: form, f: n.name }); if (!ok && !bad) { bad = n; say = words } }
    var f = form.elements
    mark(f.name, !!f.name.value.trim(), 'Please tell us your name.')
    mark(f.email, validEmail(f.email.value.trim()), 'Please enter a valid email address.')
    var ph = f.phone ? f.phone.value.trim() : ''
    mark(f.phone, !ph || (ph.length <= 40 && INQ_PHONE_RE.test(ph)), 'Please check the phone number.')
    if (f.project) mark(f.project, !!f.project.value, 'Please choose your project.')
    if (f.agree) mark(f.agree, f.agree.checked, 'Please tick the box to agree to our privacy policy.')
    msg.textContent = say
    if (bad) { try { bad.focus() } catch (e) { /* ignore */ } }
    return bad
  }
  // POST the form; ok() on { ok: true }, the server's plain words for the errors it writes for people, one fixed line otherwise
  var SERVER_WORDS = { 200: 1, 413: 1, 429: 1, 500: 1, 503: 1 }
  // One send at a time: a second Send / Enter while the first is on its way does nothing (form.__lcoBusy, not only the disabled button: Enter in a field submits too).
  // The button shows it is working at once; a refused field or a server answer frees it again.
  function lcoPost(form, msg, go, product, ok) {
    if (form.__lcoBusy) return
    if (lcoCheck(form, msg)) return
    var fd = new FormData(form)
    fd.delete('agree'); fd.delete('project')
    fd.set('product_id', product)
    if (!fd.get('phone')) fd.delete('phone')
    if (fd.has('message') && !String(fd.get('message')).trim()) fd.delete('message')
    var fallback = 'Something went wrong. Please try again, or email us at ' + INFO_MAIL + '.'
    form.__lcoBusy = true; busy(go, true); msg.textContent = ''
    var sentEmail = String(fd.get('email') || '')
    fetch(INQUIRY, { method: 'POST', body: fd, credentials: 'same-origin' }).then(function (r) {
      return r.json().catch(function () { return null }).then(function (j) {
        if (r.ok && j && j.ok === true) {
          shareEmail(sentEmail)   // the address that was sent is the visitor's address now: the chat and the other forms use it
          // the thank-you takes the popup body's place: it keeps the body's height, so the card does not jump
          var pb = form.closest('.lcobf-body'); if (pb) pb.style.minHeight = pb.offsetHeight + 'px'
          ok(); return
        }
        msg.textContent = (j && typeof j.error === 'string' && j.error && SERVER_WORDS[r.status]) ? j.error : fallback
      })
    }).catch(function () { msg.textContent = 'We could not send it. Please check your connection and try again, or email us at ' + INFO_MAIL + '.' })
      .then(function () { form.__lcoBusy = false; busy(go, false) })
  }

  // The Black Friday popup (owner 2026-11-17: "a black friday sale banner and have form to input Name, email and phone(optional) that showing everytime user access
  // the page (display banner after 3-5 seconds random of access a page, display on every page, have a button to click don't show this again on the second time it display)").
  // Every page that loads this file except /contact, 3-5 s (random) after load. The x, Escape or a click outside close it for this page only. Displays are counted in
  // localStorage; a display within 10 minutes of the last one (owner 2026-11-19) gets a "Don’t show again today" button that hides it until the end of the visitor's local day (owner 2026-11-18: "the don't show
  // this again button should work for a day ... so the next day if the user visits they will still see it, because we sometimes have other sales besides Black
  // Friday"); it shows again the next day. A sent form hides it until the end of that local day too (so does the contact band below; #5268: every hide lasts one day at most).
  // Both keys carry the campaign id (POP_ID): a new sale gets a new id, so an opt-out or a sent form from an old sale never hides it.
  // Storage blocked = it shows (as a first display, without the button it could not keep): it never hides by error. Never over the open chat panel or the welcome card.
  // Never after the end of BF.until (Nov 30) in US Central (CST, UTC-6 after Nov 1): one instant for every visitor, unlike the bar's local calendar day.
  // The words are the bar's facts (Nov 11–30, 10% off your cabinets); the terms (freight and tax excluded, one discount at a time) stay on /black-friday/, linked.
  var BF_POP_END = BF_END
  var POP_ID = 'bfpop26'   // the campaign id: a new sale's popup = a new id = new keys (displays counted afresh, no old opt-out applies)
  var BFP_N = 'lco_' + POP_ID + '_n', BFP_OFF = 'lco_' + POP_ID + '_off'   // displays so far | the local day of "Don't show again today" or of a sent form (YYYY-MM-DD)
  // owner 2026-11-19: the button shows only when the popup comes back within 10 minutes of the last display (a visitor who keeps seeing it gets the way out); a later or first display has just the X
  var BFP_T = 'lco_' + POP_ID + '_t', BFP_AGAIN_MS = 10 * 60 * 1000   // the last display's time (ms since epoch)
  // the visitor's local calendar day; the opt-out holds while it is the same day. ('never', stored by the old button before 2026-11-18, holds no day: it shows again)
  function localDay() { var d = new Date(), pad = function (n) { return (n < 10 ? '0' : '') + n }; return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) }
  var bfp = null, bfpFrom = null, bfpShownHere = false   // shown on this page: the welcome card waits for the next one (two modals in a row is too much)
  function bfpOff(v) { try { localStorage.setItem(BFP_OFF, v) } catch (e) { /* memory only */ } }
  function bfpGone() { try { var v = localStorage.getItem(BFP_OFF); return v === localDay() } catch (e) { return false } }
  // displays are counted per local day (owner 2026-11-18: the opt-out shows only from the 2nd display, the 1st has just the X — every day, since the
  // opt-out only lasts the day): stored as "YYYY-MM-DD:n"; a new day starts again at 1. An old plain count reads as a past day.
  function popTally(nKey, tKey) {
    var n = 1, kept = false, again = false
    try { var raw = String(localStorage.getItem(nKey) || ''), d = localDay(), m = /^(\d{4}-\d{2}-\d{2}):(\d+)$/.exec(raw); n = (m && m[1] === d ? parseInt(m[2], 10) : 0) + 1; var v = d + ':' + n; localStorage.setItem(nKey, v); kept = localStorage.getItem(nKey) === v } catch (e) { n = 1; kept = false }
    try { var now = Date.now(), last = parseInt(localStorage.getItem(tKey) || '', 10); again = isFinite(last) && Math.abs(now - last) <= BFP_AGAIN_MS; localStorage.setItem(tKey, String(now)); kept = kept && localStorage.getItem(tKey) === String(now) } catch (e) { again = false }
    return { n: n, kept: kept, again: again }
  }
  function bfPopArm() {
    if (Date.now() > BF_POP_END) return aiPopArm()
    if (isContactPage() || bfpGone()) return
    setTimeout(bfPopShow, 3000 + Math.floor(Math.random() * 2001))
  }
  function bfPopClose() {
    if (!bfp) return
    var n = bfp; bfp = null; if (n.parentNode) n.parentNode.removeChild(n)
    if (bfpFrom && bfpFrom.focus && document.contains(bfpFrom)) { try { bfpFrom.focus() } catch (e) { /* ignore */ } }
    autoResume()
  }
  function bfPopShow() {
    if (bfp || Date.now() > BF_POP_END || isContactPage() || bfpGone()) return
    if (state.open || (cat && !cat.hidden && !catBar)) return   // never over the chat panel or the welcome card; the next page tries again
    var t = popTally(BFP_N, BFP_T), n = t.n, kept = t.kept, again = t.again
    bfpFrom = document.activeElement; bfpShownHere = true
    bfp = el('div', 'lcobf'); bfp.setAttribute('role', 'dialog'); bfp.setAttribute('aria-modal', 'true'); bfp.setAttribute('aria-labelledby', 'lcobf-h')
    var card = el('div', 'lcobf-card'); card.tabIndex = -1
    var top = el('div', 'lcobf-top')
    top.appendChild(el('p', 'lcobf-eye', 'Last chance · Black Friday ends ' + BF.ends))
    var h = el('h2', '', '10% off your cabinets'); h.id = 'lcobf-h'; top.appendChild(h)
    var x = el('button', 'lcobf-x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Close')
    var body = el('div', 'lcobf-body')
    var p = el('p', '', 'Leave your details and we will help you plan your order while the sale is on.')
    body.appendChild(p)
    var form = el('form', 'lcobf-f'); form.noValidate = true; form.method = 'POST'; form.action = INQUIRY; form.setAttribute('data-track', 'bfpop-form')
    lcoField(form, 'Name', 'name', 'text')
    lcoField(form, 'Email', 'email', 'email')
    lcoField(form, 'Phone', 'phone', 'tel', true)
    var go = el('button', 'lcof-go', 'Send'); go.type = 'submit'; go.setAttribute('data-track', 'bfpop-send'); form.appendChild(go)
    var msg = el('p', 'lcof-msg'); msg.setAttribute('role', 'alert')
    // one link, not two (owner 2026-11-17): the sale page carries the terms and links the privacy policy
    var priv = el('p', 'lcobf-priv', 'We only use your details to reply about your project. ')
    var pa = el('a', '', 'Sale terms & privacy'); pa.href = BF.detailsHref; pa.setAttribute('data-track', 'bfpop-terms'); priv.appendChild(pa)
    var slot = el('div', 'lcof-slot'); slot.appendChild(msg); slot.appendChild(priv); form.appendChild(slot)   // an error takes the privacy line's place: nothing moves (owner 2026-11-18)
    body.appendChild(form)
    if (again && kept) {
      // the funnel step keeps its wire name popup_never (the ops book's event kinds); it now means "not again today"
      var never = el('button', 'lcobf-never', 'Don’t show again today'); never.type = 'button'; never.setAttribute('data-track', 'bfpop-today')
      never.addEventListener('click', function () { tlcForm('popup_never'); bfpOff(localDay()); bfPopClose() })
      body.appendChild(never)
    }
    var main = el('div', 'lcobf-main'); main.appendChild(top); main.appendChild(body)
    var pic = el('div', 'lcobf-pic'); pic.setAttribute('aria-hidden', 'true')   // a real kitchen of ours on the left (owner 2026-11-17)
    card.appendChild(pic); card.appendChild(main); card.appendChild(x); bfp.appendChild(card); document.body.appendChild(bfp)
    tlcForm('popup_shown', { n: n })   // which display this is for the browser (1 when storage is blocked)
    form.addEventListener('submit', function (e) {
      e.preventDefault()
      lcoPost(form, msg, go, 'Black Friday sale', function () {
        bfpOff(localDay())
        body.textContent = ''
        var done = el('p', 'lcof-ok', 'Thank you! We will reply by email, usually within one business day.'); done.setAttribute('role', 'status'); body.appendChild(done)
        var c = el('button', 'lcof-go', 'Close'); c.type = 'button'; c.style.marginTop = '14px'; c.addEventListener('click', function () { tlcForm('popup_closed', { h: 'done' }); bfPopClose() }); body.appendChild(c)
        try { c.focus() } catch (er) { /* ignore */ }
      })
    })
    // how a person closed it is told here, at each place (bfPopClose is also called by "never", the Close after sending and the band's send)
    popWire(card, x, function (h) { tlcForm('popup_closed', { h: h }) })
  }
  // the popup's x, a click outside and Escape close it; Tab stays inside the card; the card (not a field) takes the focus. said(how) is told each close.
  function popWire(card, x, said) {
    x.addEventListener('click', function () { said('x'); bfPopClose() })
    bfp.addEventListener('click', function (e) { if (e.target === bfp) { said('backdrop'); bfPopClose() } })
    bfp.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.stopPropagation(); said('esc'); bfPopClose(); return }
      if (e.key !== 'Tab') return
      var f = Array.prototype.filter.call(card.querySelectorAll('button,a[href],input,select,textarea'), function (q) { return !q.disabled && q.offsetParent !== null })
      if (!f.length) return
      var first = f[0], last = f[f.length - 1], a = document.activeElement
      if (e.shiftKey && (a === first || a === card)) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && a === last) { e.preventDefault(); first.focus() }
    })
    try { card.focus({ preventScroll: true }) } catch (e) { /* ignore */ }   // the dialog, not a field: no phone keyboard jumps up
  }

  // The AI assistant offer (owner 2026-12-05: "where's the modal on thelocalcabinetry.com? talk with AI 5% off"): after Black Friday, the same popup (look, slow entrance,
  // focus, 3-5 s after load) offers the chat's AI path (Selene, 5% off), with no end date, and shows like the Black Friday one did (owner 2026-12-06, #6372): every page load,
  // the x / Escape / a click outside close it for that page only, "Don't show again today" from the second display of the day hides it until the end of the
  // visitor's local day; so does using it (as a sent form did). A box to type in: what is typed opens the chat on the AI path and is sent there (behind the email step: sent once
  // the step is passed); a chat that is not known to be with the AI (a person may be answering) gets it in the box, for the visitor to send.
  // Never on /contact or /design/..., never over the open chat or the welcome card. Its own keys (a new id: the old lco_aipop_off held the day it was first shown).
  var aiAsk = '', AI_POP_ID = 'aipop2', AIP_N = 'lco_' + AI_POP_ID + '_n', AIP_T = 'lco_' + AI_POP_ID + '_t', AIP_OFF = 'lco_' + AI_POP_ID + '_off'
  function isDesignPage() { return /^\/design(\/|$)/.test(location.pathname) }
  function aiPopNo() {
    if (isContactPage() || isDesignPage() || state.open) return true
    try { return localStorage.getItem(AIP_OFF) === localDay() } catch (e) { return false }
  }
  function aiPopArm() { if (!aiPopNo()) setTimeout(aiPopShow, 3000 + Math.floor(Math.random() * 2001)) }
  function aiPopShow() {
    if (bfp || aiPopNo() || (cat && !cat.hidden && !catBar)) return
    var t = popTally(AIP_N, AIP_T)
    bfpFrom = document.activeElement; bfpShownHere = true
    bfp = el('div', 'lcobf lcobf-ai'); bfp.setAttribute('role', 'dialog'); bfp.setAttribute('aria-modal', 'true'); bfp.setAttribute('aria-labelledby', 'lcobf-h')
    var card = el('div', 'lcobf-card'); card.tabIndex = -1
    var top = el('div', 'lcobf-top')
    var h = el('h2', '', 'Plan your kitchen with us'); h.id = 'lcobf-h'; top.classList.add('sface-top'); top.appendChild(selene('sface-pop')); top.appendChild(h)
    var x = el('button', 'lcobf-x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.setAttribute('data-track', 'aipop-x')
    var body = el('div', 'lcobf-body')
    var line = el('p', ''); body.appendChild(line)
    aiSay(line, function (n) { return 'Talk with ' + (n ? n + ', ' : '') + 'our AI designer (5% off your order), or leave your details for a person on our team.' })
    var form = el('form', 'lcobf-f'); form.noValidate = true; form.method = 'POST'; form.action = INQUIRY; form.setAttribute('data-track', 'aipop-form')
    var pick = el('fieldset', 'lcobf-pick'); pick.appendChild(el('legend', '', 'How would you like to talk to us?'))
    function choice(val, text) {
      var l = el('label'), r = el('input'); r.type = 'radio'; r.name = 'reply_with'; r.value = val; r.setAttribute('data-track', 'aipop-pick-' + val)
      l.appendChild(r); l.appendChild(document.createTextNode(' ' + text)); pick.appendChild(l); return r
    }
    var rAi = choice('ai', 'Selene, AI assistant'), rMe = choice('person', 'A person')
    rAi.checked = true; form.appendChild(pick)
    var who = el('div', 'lcobf-who')
    lcoField(who, 'Name', 'name', 'text')
    lcoField(who, 'Email', 'email', 'email')
    lcoField(who, 'Phone', 'phone', 'tel', true)
    form.appendChild(who)
    var ask = lcoField(form, 'What would you like to build?', 'message', 'text'); ask.required = false; ask.maxLength = MAX_TEXT; ask.autocomplete = 'off'; ask.placeholder = 'A kitchen, a vanity, a closet...'
    var go = el('button', 'lcof-go'); go.type = 'submit'; form.appendChild(go)
    var msg = el('p', 'lcof-msg'); msg.setAttribute('role', 'alert'); form.appendChild(msg)
    function setWho() {
      var me = rMe.checked; who.style.display = me ? '' : 'none'
      Array.prototype.forEach.call(who.querySelectorAll('input'), function (i) { i.disabled = !me })
      setAiName(state.aiName || ''); go.setAttribute('data-track', me ? 'aipop-send' : 'aipop-chat'); msg.textContent = ''
    }
    aiSay(go, function (n) { return rMe.checked ? 'Send' : 'Chat with ' + (n || 'our AI designer') })
    rAi.addEventListener('change', setWho); rMe.addEventListener('change', setWho); setWho()
    form.addEventListener('submit', function (e) {
      e.preventDefault()
      if (!rMe.checked) return aiPopGo(ask.value.trim().slice(0, MAX_TEXT))
      lcoPost(form, msg, go, 'Website popup', function () {
        aiPopOff()
        body.textContent = ''
        var done = el('p', 'lcof-ok', 'Thank you! A person on our team will reply by email, usually within one business day.'); done.setAttribute('role', 'status'); body.appendChild(done)
        var c = el('button', 'lcof-go', 'Close'); c.type = 'button'; c.style.marginTop = '14px'; c.addEventListener('click', bfPopClose); body.appendChild(c)
        try { c.focus() } catch (er) { }
      })
    })
    body.appendChild(form)
    if (t.n > 1 && t.kept) {
      var never = el('button', 'lcobf-never', 'Don’t show again today'); never.type = 'button'; never.setAttribute('data-track', 'aipop-today')
      never.addEventListener('click', function () { aiPopOff(); bfPopClose() })
      body.appendChild(never)
    }
    var main = el('div', 'lcobf-main'); main.appendChild(top); main.appendChild(body)
    var pic = el('div', 'lcobf-pic'); pic.setAttribute('aria-hidden', 'true')
    card.appendChild(pic); card.appendChild(main); card.appendChild(x); bfp.appendChild(card); document.body.appendChild(bfp)
    popWire(card, x, function () {})
  }
  function aiPopOff() { try { localStorage.setItem(AIP_OFF, localDay()) } catch (e) { /* memory only */ } }
  function aiPopGo(text) {
    aiPopOff(); bfPopClose()
    var mine = !state.id || state.mode === 'ai'
    if (!state.id) pickRoute('ai')
    open()
    if (!text || !ta) return
    ta.value = text; grow()
    if (!mine) return
    if (!state.needEmail && !panel.classList.contains('gating')) send()
    else aiAsk = text
  }

  // The contact band (owner 2026-11-17: "have a contact form by the end every page a part of the footer … like a part that right before footer"): a soft panel
  // right before the site footer on every page that loads this file except /contact (which is the form). No footer = nothing added. The subtitle repeats the
  // site's own promise ("usually within one business day"), never more. product_id = the chosen project (Kitchen, Bathroom vanity, Closet, Other).
  var PROJECTS = ['Kitchen', 'Bathroom vanity', 'Closet', 'Other']
  function bandShow() {
    if (isContactPage() || document.querySelector('.lcoband, form[data-member]')) return   // a membership page has one form: joining
    var foot = document.querySelector('footer.site-footer')
    if (!foot) { var fs = document.querySelectorAll('body > footer'); foot = fs.length ? fs[fs.length - 1] : null }
    if (!foot || !foot.parentNode) return
    var sec = el('section', 'lcoband'); sec.setAttribute('aria-labelledby', 'lcoband-h')
    var inr = el('div', 'lcoband-in')
    var h = el('h2', '', 'Get a free design consultation'); h.id = 'lcoband-h'; inr.appendChild(h)
    inr.appendChild(el('p', 'lcoband-sub', 'Tell us about your room. We will reply with a free 3D design and a no-obligation quote, usually within one business day.'))
    var dv = el('div', 'lcoband-div'); dv.setAttribute('aria-hidden', 'true')
    var mk = el('img'); mk.src = MARK; mk.alt = ''; mk.width = 40; mk.height = 40; mk.loading = 'lazy'; mk.decoding = 'async'; dv.appendChild(mk); inr.appendChild(dv)
    var form = el('form', 'lcoband-f'); form.noValidate = true; form.method = 'POST'; form.action = INQUIRY; form.setAttribute('data-track', 'band-form')
    lcoField(form, 'Name', 'name', 'text')
    var row = el('div', 'lcoband-row')
    lcoField(row, 'Email', 'email', 'email')
    lcoField(row, 'Phone', 'phone', 'tel', true)
    form.appendChild(row)
    var pl = el('label', 'lcof-l'); pl.appendChild(document.createTextNode('Project'))
    var sel = el('select'); sel.name = 'project'; sel.required = true
    var o0 = el('option', '', 'Choose your project'); o0.value = ''; sel.appendChild(o0)
    PROJECTS.forEach(function (p) { var o = el('option', '', p); o.value = p; sel.appendChild(o) })
    pl.appendChild(sel); form.appendChild(pl)
    var ta = lcoField(form, 'Message', 'message', 'textarea', true); ta.placeholder = 'Room, sizes, door style or finish, if you have them'
    var cl = el('label', 'lcof-c'), cb = el('input'); cb.type = 'checkbox'; cb.name = 'agree'; cb.required = true
    var ct = el('span', '', 'I agree to the '); var ca = el('a', '', 'privacy policy'); ca.href = PRIVACY; ct.appendChild(ca); ct.appendChild(document.createTextNode(' and to be contacted about my project.'))
    cl.appendChild(cb); cl.appendChild(ct); form.appendChild(cl)
    var go = el('button', 'lcof-go', 'Get my free design'); go.type = 'submit'; go.setAttribute('data-track', 'band-send'); form.appendChild(go)
    var msg = el('p', 'lcof-msg'); msg.setAttribute('role', 'alert'); form.appendChild(msg)
    inr.appendChild(form); sec.appendChild(inr)
    foot.parentNode.insertBefore(sec, foot)
    form.addEventListener('submit', function (e) {
      e.preventDefault()
      lcoPost(form, msg, go, sel.value, function () {
        bfpOff(localDay()); aiPopOff(); bfPopClose()   // they gave us their details: the sale popup has nothing more to ask today
        var done = el('p', 'lcof-ok', 'Thank you! We will reply by email, usually within one business day.'); done.setAttribute('role', 'status'); done.tabIndex = -1
        done.style.minHeight = form.offsetHeight + 'px'; done.style.display = 'flex'; done.style.alignItems = 'center'; done.style.justifyContent = 'center'; done.style.textAlign = 'center'   // the page below does not jump up
        form.parentNode.replaceChild(done, form)
        try { done.focus({ preventScroll: true }) } catch (er) { /* ignore */ }
      })
    })
  }

  function catClose() { if (!cat || cat.hidden) return; cat.hidden = true; sheetCheck(); if (!catBar && catFrom && catFrom.focus) { try { catFrom.focus() } catch (e) { /* ignore */ } } autoResume() }
  function catShow() {
    try { if (localStorage.getItem(CAT_KEY)) return } catch (e) { return }   // storage blocked: never nag
    if (state.open || cat || bfp || bfpShownHere) return   // never over, or right after, the Black Friday popup; it comes on a later page
    try { localStorage.setItem(CAT_KEY, '1') } catch (e) { return }
    catFrom = document.activeElement
    cat = el('div', 'lcocat' + (catBar ? ' lcocat-bar' : '')); cat.setAttribute('role', 'dialog'); if (!catBar) cat.setAttribute('aria-modal', 'true'); cat.setAttribute('aria-label', 'Welcome to The Local Cabinetry')
    var card = el('div', 'lcocat-card'), im = el('div', 'lcocat-img'), pic = el('img'); pic.src = '/catalog/cover.jpg'; pic.alt = 'The Local Cabinetry catalog cover'; im.appendChild(pic)
    var tx = el('div', 'lcocat-tx')
    // the welcome card on a first visit (owner 2026-10-24, T-261024-23: "I don't see the first open up banner ever"): say hello, offer the design and the catalog
    tx.appendChild(el('h2', '', 'Welcome to The Local Cabinetry'))
    tx.appendChild(el('p', '', 'Cabinets made for your room. Tell us your room and see it in 3D, or start with our catalog: six door collections and seventeen finishes.'))
    var acts = el('div', 'lcocat-acts')
    var dz = el('button', 'lcocat-go', 'Design my room'); dz.type = 'button'; dz.setAttribute('data-track', 'welcome-design')
    var go = el('a', 'lcocat-alt', 'Download the catalog'); go.href = CATALOG; go.setAttribute('download', ''); go.setAttribute('data-track', 'catalog-popup')
    acts.appendChild(dz); acts.appendChild(go); tx.appendChild(acts)
    dz.addEventListener('click', function () { catClose(); open() })
    var x = el('button', 'lcocat-x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Close')
    card.appendChild(im); card.appendChild(tx); card.appendChild(x); cat.appendChild(card); document.body.appendChild(cat)
    x.addEventListener('click', catClose); go.addEventListener('click', function () { setTimeout(catClose, 0) })
    cat.addEventListener('click', function (e) { if (e.target === cat) catClose() })
    cat.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.stopPropagation(); catClose() } else if (e.key === 'Tab' && !catBar) { e.preventDefault(); var f = [dz, go, x], i = f.indexOf(document.activeElement); f[(i + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus() } })
    if (!catBar) dz.focus()
  }
  // ---- The choice, at the top of the panel before a chat starts: the AI assistant or a person. Afterwards a small link switches it.
  function ico(d) { return svg(d) }
  function picking() { return !state.id && !state.route }
  function paintRoute() {
    if (!routeBox) return
    routeBox.textContent = ''; routeBox.hidden = false
    var p = picking()
    panel.classList.toggle('picking', p)
    routeBox.className = 'lcochat-route' + (p ? '' : ' bar')
    if (p && state.person) {   // "Talk to a person": three ways (owner 2026-10-21)
      routeBox.appendChild(el('h3', '', 'Talk to a person'))
      routeBox.appendChild(emailLink(ico('M4 4h16v16H4zM4 6l8 7 8-7')))
      if (WA_URL) routeBox.appendChild(optLink(WA_URL, 'whatsapp', ico(WA_PATH), 'WhatsApp', 'Message us on WhatsApp', true))
      var back = el('button', 'lcoroute-back', 'Back'); back.type = 'button'; back.setAttribute('data-track', 'route-person-back')
      back.addEventListener('click', function () { state.person = false; paintRoute(); var f = routeBox.querySelector('.lcoroute-b'); if (f && lastPtr !== 'touch') f.focus() })
      routeBox.appendChild(back)
      return
    }
    if (p) {
      routeBox.appendChild(el('h3', '', 'How would you like to chat?'))
      routeBox.appendChild(opt('ai', ico('M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1'), 'Selene, AI assistant', 'Design and quotation, 5% off your order'))
      var pb = el('button', 'lcoroute-b human'); pb.type = 'button'; pb.setAttribute('data-track', 'route-person')
      pb.appendChild(icoBox(ico('M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z'))); var pt = el('span', 'lcoroute-t'); pt.appendChild(el('b', '', 'Talk to a person')); pt.appendChild(el('small', '', 'Email, WhatsApp or a call')); pb.appendChild(pt)
      pb.addEventListener('click', function () { state.person = true; paintRoute(); var f = routeBox.querySelector('.lcoroute-b'); if (f && lastPtr !== 'touch') f.focus() })
      routeBox.appendChild(pb)
      return
    }
    // AI chat: no in-chat "Talk to a person" (owner 2026-10-21: the choice is on the first screen; the header says AI-powered design).
    // A conversation already in human mode keeps its line and the way back to the AI assistant.
    if (!humanMode()) { routeBox.hidden = true; return }
    routeBox.appendChild(el('span', '', 'A teammate replies here'))
    var sw = el('button', 'lcochat-switch', 'Back to AI assistant'); sw.type = 'button'; sw.setAttribute('data-track', 'route-switch-ai')
    sw.addEventListener('click', function () { switchRoute('ai', sw) })
    routeBox.appendChild(sw)
  }
  function opt(val, icon, title, sub) {
    var b = el('button', 'lcoroute-b ' + val); b.type = 'button'; b.setAttribute('data-track', 'route-' + val)
    b.appendChild(icoBox(icon)); var t = el('span', 'lcoroute-t'); t.appendChild(el('b', '', title)); t.appendChild(el('small', '', sub)); b.appendChild(t)
    b.addEventListener('click', function () { pickRoute(val) })
    return b
  }
  function pickRoute(val) { setRoute(val); state.mode = ''; resetLog(); applyMode(); applyGate() }
  // WhatsApp and Call on the person path: plain links (a new tab / the phone app); nothing is sent from the chat
  function optLink(href, val, icon, title, sub, blank) {
    var a = el('a', 'lcoroute-b ' + val); a.href = href; a.setAttribute('data-track', 'route-' + val)
    if (blank) { a.target = '_blank'; a.rel = 'nofollow noopener' }
    a.appendChild(icoBox(icon)); var t = el('span', 'lcoroute-t'); t.appendChild(el('b', '', title)); t.appendChild(el('small', '', sub)); a.appendChild(t)
    return a
  }
  function icoBox(icon) { var b = el('span', 'lcoroute-ic'); b.appendChild(icon); return b }
  // Email on the person path (owner 2026-10-21): the /contact form, not a thread here. What the visitor already typed in the chat box goes along
  // in this tab's sessionStorage (never in the URL), and only when it holds no email address or phone number; the form page fills it in once.
  var EMAIL_RE = /[^\s@<>]+@[^\s@<>]+\.[a-z]{2,}/i, PHONE_RE = /(?:\+?\d[\s().\-\/]*){7,}/
  function hasContact(t) { return EMAIL_RE.test(t) || PHONE_RE.test(t) }
  function emailLink(icon) {
    var a = optLink(CONTACT, 'email', icon, 'Email us', 'Send us a message, we reply by email')
    a.addEventListener('click', function () {
      var t = ta ? ta.value.trim().slice(0, MAX_TEXT) : ''
      try { sessionStorage.setItem(PREFILL_KEY, JSON.stringify({ text: t && !hasContact(t) ? t : '' })) } catch (e) { /* the form just opens empty */ }
    })
    return a
  }
  // On the page with the contact form: fill the message (only an empty box) once, choose "a person", and bring the form into view.
  function contactPrefill() {
    var raw = null; try { raw = sessionStorage.getItem(PREFILL_KEY) } catch (e) { return }
    if (raw == null) return
    var f = document.querySelector('form[data-lead]'); if (!f) return
    try { sessionStorage.removeItem(PREFILL_KEY) } catch (e) { /* ignore */ }
    var o = {}; try { o = JSON.parse(raw) || {} } catch (e) { /* ignore */ }
    var m = f.querySelector('textarea[name=message]'), t = typeof o.text === 'string' ? o.text.slice(0, MAX_TEXT) : ''
    if (m && t && !m.value && !hasContact(t)) m.value = t
    var hr = f.querySelector('input[name=reply_with][value=person]'); if (hr) hr.checked = true
    try { (f.closest('.enquire') || f).scrollIntoView({ block: 'start' }) } catch (e) { /* ignore */ }
  }
  // No conversation yet: only the local choice changes. A conversation: the server stores the mode on the thread and answers the mode now in force.
  function switchRoute(to, b) {
    if (!state.id) { setRoute(to); state.mode = ''; resetLog(); applyMode(); return }
    if (b) b.disabled = true
    fetch(API + 'mode', { method: 'POST', headers: headers({ 'content-type': 'application/json' }), body: JSON.stringify({ mode: to }), cache: 'no-store' })
      .then(function (r) { return r.json().catch(function () { return {} }).then(function (j) { return { s: r.status, j: j } }) })
      .then(function (x) {
        if (b) b.disabled = false
        if (x.s === 200 && x.j && (x.j.mode === 'ai' || x.j.mode === 'human')) { setRoute(x.j.mode); applyMode(x.j.mode); if (x.j.mode === 'human') hideTyping(); poll(); return }
        if (x.s === 429) return showErr('Please slow down a little and try again in a minute.')
        showErr('Sorry, that did not switch. Please try again.')
      }).catch(function () { if (b) b.disabled = false; showErr('Sorry, that did not switch. Please try again.') })
  }
  // The reminder mail links to /#chat=<token> (a FRAGMENT: it never reaches a server log or a Referer). On load: clear the hash first so no token stays in the
  // address bar or the history, then send the token ONCE to the redeem endpoint, store the conversation id it returns, and open the panel on that chat.
  function resumeFromLink() {
    var m = /^#chat=([0-9a-f]{32})$/.exec(location.hash || '')
    if (!m) return
    var hadChat = !!state.id   // this device already has a conversation: a used or expired link just reopens it
    try { history.replaceState(null, '', location.pathname + location.search) } catch (e) { /* the hash may stay; the token is still sent only once */ }
    fetch(API + 'redeem', { method: 'POST', headers: { 'content-type': 'application/json', 'x-lco-design': '1' }, body: JSON.stringify({ token: m[1] }), cache: 'no-store' })
      .then(function (r) { return r.json().catch(function () { return {} }).then(function (j) { return { s: r.status, j: j } }) })
      .then(function (x) {
        if (x.s === 200 && x.j && x.j.ok && /^[0-9a-f]{32}$/.test(String(x.j.conversation || ''))) {
          state.id = x.j.conversation; setAiName(''); state.last = 0; state.seen = {}; state.lastFrom = ''; state.maxUs = 0; state.seenSent = 0; auto.armed = false; auto.upto = 0; remember()
          clearChips(); setPhoto(); applyGate(); open(); return
        }
        if (x.s === 429) return   // slow down: leave everything as it is
        open()
        if (hadChat) return
        var msg = (x.j && typeof x.j.message === 'string' && x.j.message) || 'This link can no longer be used. Please ask us for a new one.'
        if (panel.classList.contains('gating')) gateMsg.textContent = msg; else showErr(msg)
      }).catch(function () { /* offline: the normal flow stays */ })
  }
  // Opened by a finger: no programmatic focus (on a phone it only scrolls or pops the keyboard before the visitor chose anything). Keyboard and mouse keep it.
  var lastPtr = ''
  document.addEventListener('pointerdown', function (e) { lastPtr = e.pointerType || '' }, true)
  document.addEventListener('keydown', function () { lastPtr = 'key' }, true)
  // PHONES AND THE KEYBOARD (owner 2026-11-18). What was wrong: (1) applyGate focused the message box on every call, so the config read of every open and the route tap
  // popped the keyboard on its own; (2) the panel's size was written straight into its style on every visualViewport event, and whether the newest line was "at the end"
  // was measured at that moment: on Android Chrome the layout viewport shrinks first, so by then the log had already shrunk under the last line and it stayed hidden;
  // (3) nothing held the page behind the panel: a drag on the header or the composer scrolled the page, iOS moved the visual viewport with it, and the panel jumped.
  // Now: the visible area goes into --lco-vvh / --lco-vvt on <html> (at most once a frame), the panel's CSS reads them; the log remembers whether the reader is at the
  // newest line (its own scroll events) and a ResizeObserver keeps that line in view whatever shrinks it; the page behind is locked (body position:fixed, scroll restored).
  var PHONE_MQ = '(max-width:520px)', SHEET_MQ = '(max-width:760px)'
  function mq(q) { try { return window.matchMedia(q).matches } catch (e) { return false } }
  var vvQ = 0
  function vvQueue() { if (!vvQ) vvQ = requestAnimationFrame(function () { vvQ = 0; vvApply() }) }
  function vvApply() {
    if (!panel || (!state.open && !locks.nav && !locks.sheet)) return
    var v = window.visualViewport, de = document.documentElement
    de.style.setProperty('--lco-vvh', (v ? v.height : window.innerHeight) + 'px')
    de.style.setProperty('--lco-vvt', (v ? Math.max(0, v.offsetTop) : 0) + 'px')
    var phone = state.open && mq(PHONE_MQ)
    panel.classList.toggle('lcochat-vv', phone)
    scrollLock('chat', phone)
    if (phone && state.stick) log.scrollTop = log.scrollHeight
    fitNav()
  }
  function fitViewport() { vvApply() }   // now, not on the next frame: on open and close
  // Page scroll lock for full-screen sheets on phones (the chat panel, the site menu, the popup): body position:fixed at -scrollY, put back exactly on release.
  // Several may hold it at once (locks by name); the last one out restores the scroll (instantly: the site sets scroll-behavior:smooth).
  var locks = {}, lockY = 0, lockStyle = null
  function scrollLock(why, on) {
    var b = document.body, de = document.documentElement
    if (!b || !!locks[why] === !!on) return
    var had = Object.keys(locks).length > 0
    if (on) locks[why] = 1; else delete locks[why]
    var has = Object.keys(locks).length > 0
    if (has === had) return
    if (has) {
      lockY = window.scrollY || window.pageYOffset || 0; lockStyle = b.getAttribute('style')
      b.style.position = 'fixed'; b.style.top = -lockY + 'px'; b.style.left = '0'; b.style.right = '0'; b.style.width = '100%'; b.style.overflow = 'hidden'
      de.classList.add('lco-locked')
    } else {
      if (lockStyle == null) b.removeAttribute('style'); else b.setAttribute('style', lockStyle)
      de.classList.remove('lco-locked')
      var sb = de.style.scrollBehavior; de.style.scrollBehavior = 'auto'
      window.scrollTo(0, lockY)
      de.style.scrollBehavior = sb
      lastY = Math.max(0, window.scrollY || 0); closedAt = Date.now()   // the restored place is not the visitor scrolling: the chat button stays
    }
  }
  // the site menu (#site-nav.is-open, the hamburger on phones) and the full-screen sheets (the popup; the welcome card where it is a modal): the same lock
  var siteNav = null
  function fitNav() {
    if (!siteNav) return
    // touch the class only when it changes: classList.add / remove write the attribute even when nothing changes, and the observer on #site-nav's class
    // would call this again, for ever (it hung the page in CI)
    var on = siteNav.classList.contains('lco-navscroll')
    if (!locks.nav) { if (on) { siteNav.style.maxHeight = ''; siteNav.classList.remove('lco-navscroll') } return }
    var v = window.visualViewport, h = v ? v.height : window.innerHeight, top = siteNav.getBoundingClientRect().top - (v ? v.offsetTop : 0)
    siteNav.style.maxHeight = Math.max(160, h - Math.max(0, top)) + 'px'; if (!on) siteNav.classList.add('lco-navscroll')
  }
  function sheetCheck() {
    var phone = mq(SHEET_MQ), navWas = !!locks.nav
    var navOn = phone && !!siteNav && siteNav.classList.contains('is-open')
    var sheet = phone && !!(document.querySelector('.lcobf:not([hidden])') || document.querySelector('.lcocat:not([hidden]):not(.lcocat-bar)'))
    scrollLock('nav', navOn); scrollLock('sheet', sheet)
    vvApply(); fitNav()
    // the header hides when the page scrolls down (hdr.js): the restored scroll position is not the visitor scrolling, so it stays shown
    if (navWas && !navOn) setTimeout(function () { var h = document.querySelector('.hdr'); if (h) h.classList.remove('hdr-hide') }, 120)
  }
  function sheetWatch() {
    siteNav = document.getElementById('site-nav')
    var navWasOpen = !!siteNav && siteNav.classList.contains('is-open')
    if (siteNav && window.MutationObserver) new MutationObserver(function () { var o = siteNav.classList.contains('is-open'); if (o !== navWasOpen) { navWasOpen = o; sheetCheck() } }).observe(siteNav, { attributes: true, attributeFilter: ['class'] })
    if (window.MutationObserver) new MutationObserver(sheetCheck).observe(document.body, { childList: true })   // the popup and the welcome card are added to / removed from body
    try { window.matchMedia(SHEET_MQ).addEventListener('change', sheetCheck) } catch (e) { /* old Safari: the next open checks again */ }
  }
  function open(quiet) {
    if (quiet !== true) { catClose(); bfPopClose() } else if (catBar) catClose()
    state.open = true; panel.hidden = false; showBtn(); setUnread(false); btn.setAttribute('aria-expanded', 'true'); btn.classList.add('open'); checkOnline(); state.stick = true; fitViewport()
    if (state.id) poll()   // only re-reads a conversation this browser already has
    if (quiet !== true && lastPtr !== 'touch') setTimeout(function () { var f = picking() && routeBox.querySelector('.lcoroute-b'); (f || (panel.classList.contains('gating') ? gateIn : ta)).focus() }, 0)
    maybeSeen()
  }
  function close() {
    state.open = false; panel.hidden = true; btn.setAttribute('aria-expanded', 'false'); btn.classList.remove('open'); clearTimeout(state.timer); if (listening()) state.timer = setTimeout(poll, nextDelay()); else liveStop()
    panel.classList.remove('lcochat-vv', 'lcochat-kb'); scrollLock('chat', false); fitBtn()   // the page is back where it was before lastY / closedAt are read
    lastY = Math.max(0, window.scrollY || 0); closedAt = Date.now()   // the phone keyboard closing moves the page: not a scroll by the visitor
    if (lastPtr !== 'touch') btn.focus()
  }

  function mount() {
    var ph = document.querySelector('button[data-lco-chat]')   // the button the page already shows (so a very early tap is not lost); adopted, not duplicated
    if (!ph && document.querySelector('[data-lco-chat]')) return
    var css = el('style'); css.textContent = CSS; document.head.appendChild(css)

    btn = ph || el('button', 'lcochat-btn')
    if (ph) ph.textContent = ''
    btn.type = 'button'
    btn.setAttribute('data-lco-chat', '')
    btn.setAttribute('data-track', 'chat-open')
    btn.setAttribute('aria-haspopup', 'dialog'); btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-label', label)
    btn.appendChild(selene())
    btn.appendChild(el('span', '', label))

    panel = el('div', 'lcochat-panel'); panel.hidden = true
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Chat with The Local Cabinetry')
    var head = el('div', 'lcochat-head')
    headAv = avatar(false); head.appendChild(headAv)
    var who = el('div', 'lcochat-who')
    who.appendChild(el('h2', '', 'The Local Cabinetry'))
    var st = el('div', 'lcochat-st'); dot = el('span', 'lcochat-dot'); stText = el('span', '', 'Online'); st.appendChild(dot); st.appendChild(stText)
    modeLine = el('div', 'lcochat-st lcochat-mode'); modeLine.hidden = true
    who.appendChild(st); who.appendChild(modeLine); head.appendChild(who)
    var hb = el('div', 'lcochat-hb')   // no 'open bigger' link to /design here (owner 2026-10-21: the chat and the design page are different things)
    if (WA_URL) {
      var wh = el('a', 'lcochat-x'); wh.href = WA_URL; wh.target = '_blank'; wh.rel = 'nofollow noopener'; wh.title = 'Message us on WhatsApp'
      wh.setAttribute('aria-label', 'Message us on WhatsApp'); wh.setAttribute('data-track', 'chat-whatsapp')
      wh.appendChild(svg(WA_PATH)); hb.appendChild(wh)
    }
    var x = el('button', 'lcochat-x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Close chat'); x.setAttribute('data-track', 'chat-close')
    hb.appendChild(x); head.appendChild(hb)
    log = el('div', 'lcochat-log'); log.setAttribute('role', 'log'); log.setAttribute('aria-live', 'polite'); log.setAttribute('aria-label', 'Conversation')
    var logw = el('div', 'lcochat-logw'); logw.appendChild(log)
    downB = el('button', 'lcochat-down'); downB.type = 'button'; downB.hidden = true; downB.setAttribute('aria-label', 'Jump to the latest message'); downB.appendChild(svg('M12 5v14M6 13l6 6 6-6')); logw.appendChild(downB)
    downB.addEventListener('click', scrollDown)
    // the reader is at the newest line (or not): remembered from the log's own scroll, so a keyboard that shrinks the log first cannot fool it
    log.addEventListener('scroll', function () { var away = log.scrollHeight - log.scrollTop - log.clientHeight >= 80; state.stick = !away; setDown(away) }, { passive: true })
    // whatever shrinks or grows the log (the keyboard, the composer growing, an error line): the newest line stays in view for a reader who was there
    if (window.ResizeObserver) new ResizeObserver(function () { if (state.stick) log.scrollTop = log.scrollHeight }).observe(log)
    err = el('div', 'lcochat-err'); err.hidden = true; err.setAttribute('role', 'alert')

    var box = el('div', 'lcochat-box'), pi = el('div', 'lcochat-pi')
    chips = el('div', 'lcochat-tools')
    var rw = el('div', 'lcochat-row')
    photoIn = el('input'); photoIn.type = 'file'; photoIn.accept = upAccept; photoIn.multiple = true; photoIn.hidden = true
    photoB = el('button', 'lcochat-ic'); photoB.type = 'button'; photoB.setAttribute('aria-label', 'Add a photo, plan or document'); setPhoto()
    photoB.appendChild(svg('M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48'))
    photoB.addEventListener('click', function () { if (state.id) photoIn.click() })
    ta = el('textarea'); ta.rows = 1; ta.maxLength = MAX_TEXT; ta.placeholder = 'Type your message'; ta.setAttribute('aria-label', 'Your message')
    sendB = el('button', 'lcochat-send'); sendB.type = 'button'; sendB.setAttribute('aria-label', 'Send'); sendB.setAttribute('data-track', 'chat-send')
    sendB.appendChild(svg('M22 2L11 13M22 2l-7 20-4-9-9-4z'))
    rw.appendChild(photoB); rw.appendChild(sendB); rw.appendChild(photoIn)
    pi.appendChild(chips); pi.appendChild(ta); pi.appendChild(rw); box.appendChild(pi)

    gate = el('div', 'lcochat-gate'); gate.hidden = true
    gate.appendChild(el('h3', '', ASK_EMAIL))
    var gf = el('form', 'lcochat-gate-f'); gf.noValidate = true
    gateIn = el('input'); emailAttrs(gateIn); gateIn.placeholder = 'you@example.com'; gateIn.setAttribute('aria-label', 'Your email'); keepInView(gateIn)
    gateGo = el('button', 'lcochat-gate-go', 'Start chat'); gateGo.type = 'submit'
    gateMsg = el('div', 'lcochat-gate-msg'); gateMsg.setAttribute('role', 'status')
    var gn = el('p', 'lcochat-gate-note', EMAIL_NOTE)
    gf.appendChild(gateIn); gf.appendChild(gn); gf.appendChild(gateGo); gf.appendChild(gateMsg); gate.appendChild(gf)
    gateIn.addEventListener('input', function () { if (validEmail(gateIn.value.trim())) gateGo.setAttribute('data-track', 'gate-start'); else gateGo.removeAttribute('data-track') })
    gf.addEventListener('submit', function (e) {
      e.preventDefault()
      var v = gateIn.value.trim().toLowerCase()
      if (!validEmail(v)) { gateMsg.textContent = 'Please enter a valid email address.'; return }
      setEmail(v); gateMsg.textContent = ''; applyGate()
    })
    routeBox = el('div', 'lcochat-route')
    mailBar = el('div', 'lcochat-mail'); mailBar.hidden = true
    panel.appendChild(head); panel.appendChild(routeBox); panel.appendChild(mailBar); panel.appendChild(gate); panel.appendChild(logw); panel.appendChild(err); panel.appendChild(box)
    document.body.appendChild(btn); document.body.appendChild(panel)
    applyGate()
    resumeFromLink()
    window.addEventListener('hashchange', resumeFromLink)   // the link pasted into a tab that is already on the site
    greet(); applyMode()
    if (state.id) { auto.probe = true; checkOnline(); state.timer = setTimeout(poll, 1200) }
    if (!(s && s.dataset && s.dataset.only === 'chat')) { annShow(); fsShow(); memberOffer(); catArm(); bandShow(); bfPopArm() }

    btn.addEventListener('click', function () { if (state.open) close(); else open() })
    if (window.__lcoQ) { window.__lcoQ = 0; open() }   // a tap that came before this file was ready
    document.addEventListener('click', function (e) {   // a link marked data-open-chat opens the panel (the choice is at its top)
      var a = e.target && e.target.closest ? e.target.closest('a[data-open-chat]') : null
      if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey) return
      e.preventDefault(); if (!state.open) open()
    }, true)
    syncRouteFields()
    contactPrefill()
    x.addEventListener('click', close)
    sendB.addEventListener('click', send)
    ta.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send() } })
    ta.addEventListener('input', grow); ta.addEventListener('input', function () { face() })
    photoIn.addEventListener('change', pickPhoto)
    panel.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.stopPropagation(); if (state.peekClose) { state.peekClose(); return } close(); return }
      if (e.key !== 'Tab') return
      var f = Array.prototype.filter.call(panel.querySelectorAll('button,a[href],textarea,input:not([hidden])'), function (n) { return !n.disabled && n.offsetParent !== null })
      if (!f.length) return
      var first = f[0], last = f[f.length - 1]
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
    })
    document.addEventListener('visibilitychange', function () { if (!document.hidden && state.id && listening()) { poll(); maybeSeen() } })
    if (window.visualViewport) { window.visualViewport.addEventListener('resize', vvQueue); window.visualViewport.addEventListener('scroll', vvQueue) }
    window.addEventListener('resize', vvQueue)
    // iOS can be late (or silent) with the resize when the keyboard comes and goes: measure again on focus changes inside the panel, and once more after the animation.
    // With the keyboard up the composer drops the home-bar inset (the keyboard covers that strip).
    function kb(e) {
      var t = e.target, on = e.type === 'focusin' && t && /^(INPUT|TEXTAREA)$/.test(t.tagName) && t.type !== 'file'
      panel.classList.toggle('lcochat-kb', !!on && mq(PHONE_MQ)); vvQueue(); setTimeout(vvQueue, 350)
    }
    panel.addEventListener('focusin', kb); panel.addEventListener('focusout', kb)
    sheetWatch()
    // the site's own email fields (/contact, product pages, membership): the same phone keyboard, and the visitor's address when it is known
    Array.prototype.forEach.call(document.querySelectorAll('form[data-lead] input[type=email], form.member-form input[type=email]'), function (i) { emailAttrs(i); keepInView(i); if (state.email && !i.value) i.value = state.email })
    var fitQ = 0
    function fitQueue() { if (!fitQ) fitQ = requestAnimationFrame(function () { fitQ = 0; fitBtn() }) }
    // the pill/round choice is made when scrolling settles (150 ms), not on every frame, so the button never flickers mid-scroll
    var fitT = 0
    window.addEventListener('scroll', function () { clearTimeout(fitT); fitT = setTimeout(fitQueue, 150); hideOnScroll() }, { passive: true }); window.addEventListener('resize', fitQueue)
    window.addEventListener('load', function () { fitQueue(); setTimeout(fitQueue, 1200) }); fitBtn(); setTimeout(fitQueue, 1200)   // again after the page's 0.7 s rise-in
  }

  // Hide while scrolling down; back on scroll up, after ~600 ms of no scrolling, and at the page end. Never while the chat is open.
  var lastY = window.scrollY || 0, idleT = 0, closedAt = 0
  function atEnd() { var d = document.documentElement; return window.innerHeight + window.scrollY >= d.scrollHeight - 4 }
  function showBtn() { clearTimeout(idleT); if (btn && btn.classList.contains('lcochat-hide')) { btn.classList.remove('lcochat-hide'); fitBtn() } }
  function hideOnScroll() {
    if (!btn) return
    var y = Math.max(0, window.scrollY || 0), dy = y - lastY
    if (Math.abs(dy) < 8 && !atEnd()) return   // iOS bounce and toolbar collapse: ignore small moves
    lastY = y
    if (Date.now() - closedAt < 400) return
    clearTimeout(idleT)
    // a keyboard user who is on the button keeps it; after a mouse close the button has focus too, but that must not pin it
    var keyFocus = document.activeElement === btn && (function () { try { return btn.matches(':focus-visible') } catch (e) { return false } })()
    if (state.open || dy < 0 || atEnd() || keyFocus) { showBtn(); return }
    btn.classList.add('lcochat-hide')
    idleT = setTimeout(showBtn, 600)
  }

  // Round icon button while any text or link sits under the full pill; the full "Chat with us" pill where the page is clear
  var fullW = 0
  function fitBtn() {
    if (!btn || state.open) return
    // layout box, not getBoundingClientRect: the hide transform may still be sliding it back in
    var r = { width: btn.offsetWidth, right: btn.offsetLeft + btn.offsetWidth, bottom: btn.offsetTop + btn.offsetHeight }
    if (!r.width || btn.classList.contains('lcochat-hide')) return
    if (!btn.classList.contains('lcochat-sm')) fullW = r.width
    var box = { left: r.right - (fullW || r.width), right: r.right, top: r.bottom - 48, bottom: r.bottom }
    var seen = [], hit = false
    for (var xi = 0; xi < 5 && !hit; xi++) {
      for (var yi = 0; yi < 3 && !hit; yi++) {   // rows at the pill's top edge, middle and bottom edge
        var px = box.left + (box.right - box.left) * (xi + 0.5) / 5, py = box.top + [2, 24, 46][yi]
        var els = document.elementsFromPoint ? document.elementsFromPoint(px, py) : []
        for (var i = 0; i < els.length && !hit; i++) {
          var n = els[i]
          if (n === btn || btn.contains(n) || n === document.body || n === document.documentElement || seen.indexOf(n) >= 0) continue
          if (panel && panel.contains(n)) continue
          seen.push(n)
          // a small element (a line, a link, a card label): all its text; a big container: only its own text
          var deep = n.getBoundingClientRect().height < 400
          var texts = [], c
          if (deep) { var tw = document.createTreeWalker(n, 4); while ((c = tw.nextNode())) texts.push(c) }
          else { for (c = n.firstChild; c; c = c.nextSibling) if (c.nodeType === 3) texts.push(c) }
          for (var t = 0; t < texts.length && !hit; t++) {
            c = texts[t]
            if (!c.nodeValue.trim()) continue
            var rg = document.createRange(); rg.selectNodeContents(c)
            var rs = rg.getClientRects()
            for (var k = 0; k < rs.length; k++) {
              var q = rs[k]
              if (q.right > box.left && q.left < box.right && q.bottom > box.top && q.top < box.bottom) { hit = true; break }
            }
          }
        }
      }
    }
    btn.classList.toggle('lcochat-sm', hit)
  }

  if (document.body) mount()
  else document.addEventListener('DOMContentLoaded', mount)
})()
