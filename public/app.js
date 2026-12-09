const app = document.getElementById('app');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money = (n) => new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', maximumFractionDigits: 0 }).format(Number(n || 0));
const roomPrices = { standard: 2500, deluxe: 3800, family: 6200 };
const maxGuests = { standard: 2, deluxe: 3, family: 5 };
const form = document.getElementById('booking-form');
const result = document.getElementById('booking-result');
const checkIn = document.getElementById('checkIn');
const checkOut = document.getElementById('checkOut');
const roomType = document.getElementById('roomType');
const guests = document.getElementById('guests');
const reserveBtn = document.getElementById('reserve-btn');

function localDate(date) {
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 10);
}
const today = localDate(new Date());
checkIn.min = today;
checkOut.min = today;
checkIn.addEventListener('change', () => {
  checkOut.min = checkIn.value || today;
  if (checkOut.value && checkOut.value <= checkIn.value) checkOut.value = '';
  updateEstimate();
});
[checkOut, roomType, guests].forEach((el) => el.addEventListener('change', updateEstimate));
document.querySelectorAll('.choose-room').forEach((button) => button.addEventListener('click', () => {
  roomType.value = button.dataset.room;
  updateGuestOptions();
  updateEstimate();
  document.getElementById('stay').scrollIntoView({ behavior: 'smooth' });
}));
function updateGuestOptions() {
  const max = maxGuests[roomType.value];
  [...guests.options].forEach((option) => { option.disabled = Number(option.value) > max; });
  if (Number(guests.value) > max) guests.value = String(max);
}
function updateEstimate() {
  updateGuestOptions();
  if (!checkIn.value || !checkOut.value || checkOut.value <= checkIn.value) {
    document.getElementById('estimate-label').textContent = 'Select dates to see your total';
    document.getElementById('estimate-total').textContent = '—';
    return;
  }
  const nights = Math.round((new Date(`${checkOut.value}T00:00:00Z`) - new Date(`${checkIn.value}T00:00:00Z`)) / 86400000);
  document.getElementById('estimate-label').textContent = `${nights} night${nights === 1 ? '' : 's'} · estimated total`;
  document.getElementById('estimate-total').textContent = money(nights * roomPrices[roomType.value]);
}
function showResult(kind, title, body) {
  result.hidden = false;
  result.className = `booking-result ${kind}`;
  result.innerHTML = `<strong>${esc(title)}</strong><p>${esc(body)}</p>`;
}
async function loadReservations() {
  const container = document.getElementById('reservation-list');
  try {
    const response = await fetch('/api/reservations');
    if (!response.ok) throw new Error('Could not load reservations.');
    const reservations = await response.json();
    if (!reservations.length) {
      container.innerHTML = '<div class="empty-state"><span>✦</span><strong>Your next story starts here.</strong><p>You have no reservations yet. Choose a room above to plan your stay.</p></div>';
      return;
    }
    container.innerHTML = reservations.map((r) => `
      <article class="reservation-row">
        <div class="reservation-icon">S</div>
        <div class="reservation-main"><span class="eyebrow">${esc(r.reservation_code || `SD-${r.id}`)}</span><h3>${esc(r.room_name)}</h3><p>${esc(String(r.check_in).slice(0,10))} → ${esc(String(r.check_out).slice(0,10))} · ${esc(r.nights)} night(s) · ${esc(r.guests)} guest(s)</p></div>
        <div class="reservation-total"><span class="status-pill">${esc(r.status)}</span><strong>${money(r.total_price)}</strong></div>
      </article>`).join('');
  } catch (_err) {
    container.innerHTML = '<div class="empty-state">Could not load reservations. Refresh the page and try again.</div>';
  }
}
fetch('/api/me')
  .then((r) => { if (!r.ok) { location.href = '/'; throw new Error('Not signed in'); } return r.json(); })
  .then((u) => {
    document.getElementById('nav-name').textContent = u.full_name.split(' ')[0];
    document.getElementById('welcome-title').textContent = `Welcome back, ${u.full_name.split(' ')[0]}.`;
    document.getElementById('guest-email').textContent = u.email;
    const avatar = document.getElementById('guest-avatar');
    if (u.profile_picture) {
      avatar.innerHTML = `<img src="${esc(u.profile_picture)}" alt="">`;
    } else avatar.textContent = (u.full_name || 'S').charAt(0).toUpperCase();
    loadReservations();
  }).catch(() => {});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  result.hidden = true;
  reserveBtn.disabled = true;
  reserveBtn.innerHTML = 'Saving reservation…';
  try {
    const response = await fetch('/api/reservations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ roomType: roomType.value, checkIn: checkIn.value, checkOut: checkOut.value, guests: Number(guests.value) }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Could not create reservation.');
    const notification = data.notification || {};
    showResult('success', `Reservation confirmed · ${data.reservation.reservation_code}`,
      `${data.message} ${notification.status === 'Success' ? 'Confirmation email accepted by the notification service.' : notification.message || 'Email notification was not sent.'}`);
    form.reset();
    checkIn.min = today; checkOut.min = today;
    updateEstimate();
    await loadReservations();
    document.getElementById('reservations').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (error) {
    showResult('error', 'We couldn’t complete that reservation', error.message);
  } finally {
    reserveBtn.disabled = false;
    reserveBtn.innerHTML = 'Request reservation <span>→</span>';
  }
});
updateGuestOptions();
updateEstimate();
