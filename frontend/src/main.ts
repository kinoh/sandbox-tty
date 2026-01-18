interface Session {
  id: string;
  name: string;
  devid: string;
  status: 'running' | 'stopping' | 'stopped';
  active_count: number;
  last_disconnect_at: string | null;
  created_at: string;
  updated_at: string;
}

interface CreateSessionResponse {
  id: string;
  name: string;
  devid: string;
  status: 'running' | 'stopping' | 'stopped';
  connect_url: string;
  active_count: number;
  last_disconnect_at: string | null;
}

const API_BASE = '/api';

async function createSession(name: string): Promise<CreateSessionResponse> {
  const response = await fetch(`${API_BASE}/sessions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name })
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to create session');
  }

  return response.json();
}

async function fetchSessions(): Promise<Session[]> {
  const response = await fetch(`${API_BASE}/sessions`);

  if (!response.ok) {
    throw new Error('Failed to fetch sessions');
  }

  return response.json();
}

async function stopSession(id: string): Promise<void> {
  const response = await fetch(`${API_BASE}/sessions/${id}/stop`, {
    method: 'POST'
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to stop session');
  }
}

function showError(message: string): void {
  const errorEl = document.getElementById('error')!;
  errorEl.textContent = message;
  errorEl.style.display = 'block';

  setTimeout(() => {
    errorEl.style.display = 'none';
  }, 5000);
}

function renderSession(session: Session): string {
  const statusClass = session.status === 'running'
    ? 'status-running'
    : session.status === 'stopping'
      ? 'status-stopping'
      : 'status-stopped';
  const connectUrl = `/rtty/${session.devid}`;

  return `
    <div class="session-item">
      <div class="session-info">
        <div class="session-name">${escapeHtml(session.name)}</div>
        <div class="session-meta">
          <span class="status-badge ${statusClass}">${session.status}</span>
          <span>DevID: ${session.devid}</span>
          | <span>Active: ${session.active_count}</span>
          ${session.last_disconnect_at ? `| <span>Last disconnect: ${new Date(session.last_disconnect_at).toLocaleString()}</span>` : ''}
        </div>
      </div>
      <div class="session-actions">
        ${session.status === 'running' ? `
          <button class="btn-connect" onclick="window.open('${connectUrl}', '_blank')">Connect</button>
          <button class="btn-stop" onclick="handleStop('${session.id}')">Stop</button>
        ` : session.status === 'stopping' ? `
          <span class="status-note">Stopping...</span>
        ` : ''}
      </div>
    </div>
  `;
}

function escapeHtml(text: string): string {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

async function renderSessions(): Promise<void> {
  try {
    const sessions = await fetchSessions();
    const orderedSessions = [...sessions].sort((a, b) => {
      const statusRank = (status: Session['status']): number => {
        if (status === 'running') {
          return 0;
        }
        if (status === 'stopping') {
          return 1;
        }
        return 2;
      };

      const statusDiff = statusRank(a.status) - statusRank(b.status);
      if (statusDiff !== 0) {
        return statusDiff;
      }

      const createdA = Date.parse(a.created_at);
      const createdB = Date.parse(b.created_at);

      if (createdA !== createdB) {
        return createdB - createdA;
      }

      return a.id.localeCompare(b.id);
    });
    const listEl = document.getElementById('session-list')!;

    if (orderedSessions.length === 0) {
      listEl.innerHTML = '<p style="color: #666;">No sessions yet. Create one to get started.</p>';
      return;
    }

    listEl.innerHTML = orderedSessions.map(renderSession).join('');
  } catch (error) {
    showError(error instanceof Error ? error.message : 'Failed to load sessions');
  }
}

async function handleStop(id: string): Promise<void> {
  if (!confirm('Are you sure you want to stop this session?')) {
    return;
  }

  try {
    await stopSession(id);
    await renderSessions();
  } catch (error) {
    showError(error instanceof Error ? error.message : 'Failed to stop session');
  }
}

// Make handleStop available globally for onclick
(window as any).handleStop = handleStop;

// Form submission
const form = document.getElementById('create-form') as HTMLFormElement;
const nameInput = document.getElementById('session-name') as HTMLInputElement;

form.addEventListener('submit', async (e) => {
  e.preventDefault();

  const name = nameInput.value.trim();
  if (!name) {
    showError('Session name is required');
    return;
  }

  try {
    const session = await createSession(name);
    nameInput.value = '';
    await renderSessions();

    // Open connection in new tab
    window.open(session.connect_url, '_blank');
  } catch (error) {
    showError(error instanceof Error ? error.message : 'Failed to create session');
  }
});

// Auto-refresh sessions every 5 seconds
setInterval(renderSessions, 5000);

// Initial render
renderSessions();
