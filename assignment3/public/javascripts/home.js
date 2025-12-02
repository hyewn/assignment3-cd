import { ensureLogin, doLogout, fetchAuth } from './auth.js';

(async () => {
  const me = await ensureLogin();
  if (!me) return;

  document.getElementById('who').textContent =
    `${me.username} (${me.realname})`;
  document.getElementById('submitter').textContent =
    `${(window.SUBMITTER_NAME || '')}`;

  document.getElementById('btn-logout').addEventListener('click', doLogout);

  const tbody = document.getElementById('room-tbody');
  const btnRefresh = document.getElementById('btn-refresh');
  const btnCreate = document.getElementById('btn-create-room');

  async function loadRooms() {
    const res = await fetchAuth('/api/rooms');
    if (!res || !res.ok) {
      tbody.innerHTML =
        '<tr><td colspan="4">방 목록을 불러올 수 없습니다.</td></tr>';
      return;
    }
    const list = await res.json();
    if (!list.length) {
      tbody.innerHTML =
        '<tr><td colspan="4">방이 없습니다.</td></tr>';
      return;
    }

    tbody.innerHTML = '';
    list.forEach((room) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${room.title}</td>
        <td>${room.count} / 3</td>
        <td>${room.canJoin ? '가능' : '불가'}</td>
        <td>
          <button data-id="${room.id}" ${room.canJoin ? '' : 'disabled'}>
            ${room.canJoin ? '참여' : '입장불가'}
          </button>
        </td>
      `;
      tbody.appendChild(tr);
    });

    tbody.querySelectorAll('button[data-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        location.href = `/room/${id}`;
      });
    });
  }

  btnRefresh.addEventListener('click', loadRooms);

  btnCreate.addEventListener('click', async () => {
    const title = window.prompt('방 제목을 입력하세요.');
    if (title === null) return;
    const trimmed = title.trim();
    if (!trimmed) {
      alert('방 제목을 입력하세요.');
      return;
    }

    const res = await fetchAuth('/api/rooms', {
      method: 'POST',
      body: JSON.stringify({ title: trimmed }),
    });
    if (!res || !res.ok) {
      alert('방 생성 실패');
      return;
    }
    const { id } = await res.json();
    location.href = `/room/${id}`;
  });

  loadRooms();
})();