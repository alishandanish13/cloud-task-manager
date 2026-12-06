
'use strict';

const $ = (selector) => document.querySelector(selector);
const STATUS_LABELS = { todo: 'To do', 'in-progress': 'In progress', done: 'Done' };

async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: options.body ? { 'Content-Type': 'application/json' } : undefined,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  if (response.status === 204) return null;
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Request failed');
  return data;
}

// Creates an element. Text is always added as text, never as HTML.
function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function showMessage(text) {
  const message = $('#message');
  message.textContent = text;
  message.hidden = !text;
}

// Runs an action, shows any error, then reloads the page data.
async function run(action) {
  try {
    showMessage('');
    await action();
    await refresh();
  } catch (error) {
    showMessage(error.message);
  }
}

function renderDashboard(summary) {
  const cards = [
    ['Total tasks', summary.totalTasks],
    ['To do', summary.byStatus.todo],
    ['In progress', summary.byStatus['in-progress']],
    ['Done', summary.byStatus.done],
    ['Overdue', summary.overdue],
    ['Unassigned', summary.unassigned],
    ['High priority', summary.highPriority],
  ];

  $('#cards').replaceChildren(
    ...cards.map(([label, value]) => {
      const card = element('div', undefined, 'card');
      card.append(element('strong', String(value)), element('span', label));
      return card;
    }),
  );

  $('#progress').value = summary.completionPercent;
  $('#progress-text').textContent = `${summary.completionPercent}%`;

  $('#workload').replaceChildren(
    ...summary.byMember.map((m) =>
      element('li', `${m.name}: ${m.done} of ${m.total} done`),
    ),
  );
}

function renderMembers(members) {
  const select = $('#assignee');
  const chosen = select.value;

  select.replaceChildren(
    new Option('Unassigned', ''),
    ...members.map((m) => new Option(m.name, m.id)),
  );

  select.value = members.some((m) => String(m.id) === chosen) ? chosen : '';

  $('#member-list').replaceChildren(
    ...members.map((member) => {
      const item = element('li');
      const label = member.role ? `${member.name} (${member.role})` : member.name;

      const remove = element('button', 'Remove', 'secondary');
      remove.type = 'button';

      remove.addEventListener('click', () =>
        run(() => api(`/api/members/${member.id}`, { method: 'DELETE' })),
      );

      item.append(element('span', label, 'grow'), remove);
      return item;
    }),
  );

  if (!members.length) {
    $('#member-list').append(element('li', 'No members yet.', 'empty'));
  }
}

function renderTasks(tasks, members) {
  const names = new Map(members.map((m) => [m.id, m.name]));

  $('#task-list').replaceChildren(
    ...tasks.map((task) => {
      const item = element('li', undefined, task.status);
      const text = element('div', undefined, 'grow');

      const details = [
        names.get(task.assigneeId) || 'Unassigned',
        `${task.priority} priority`,
      ];

      if (task.dueDate) details.push(`due ${task.dueDate}`);
      if (task.description) details.push(task.description);

      text.append(
        element('strong', task.title),
        element('small', details.join(' · ')),
      );

      // Edit task title
      const edit = element('button', 'Edit', 'secondary');
      edit.type = 'button';

      edit.addEventListener('click', () => {
        const input = element('input');
        input.type = 'text';
        input.value = task.title;
        input.maxLength = 120;
        input.required = true;
        input.setAttribute('aria-label', `Edit title of ${task.title}`);

        const save = element('button', 'Save');
        save.type = 'button';

        const cancel = element('button', 'Cancel', 'secondary');
        cancel.type = 'button';

        text.replaceChildren(input);
        item.replaceChildren(text, save, cancel);

        input.focus();
        input.select();

        // Cancel editing
        cancel.addEventListener('click', () => refresh());

        // Save updated title
        save.addEventListener('click', () => {
          const newTitle = input.value.trim();

          if (!newTitle) {
            showMessage('Task title cannot be empty.');
            input.focus();
            return;
          }

          if (newTitle.length > 120) {
            showMessage('Task title cannot exceed 120 characters.');
            input.focus();
            return;
          }

          run(() =>
            api(`/api/tasks/${task.id}`, {
              method: 'PATCH',
              body: { title: newTitle },
            }),
          );
        });

        // Keyboard shortcuts
        input.addEventListener('keydown', (event) => {
          if (event.key === 'Enter') save.click();
          if (event.key === 'Escape') cancel.click();
        });
      });

      // Change task status
      const status = element('select');
      status.setAttribute('aria-label', `Status of ${task.title}`);

      for (const [value, label] of Object.entries(STATUS_LABELS)) {
        status.append(
          new Option(label, value, false, value === task.status),
        );
      }

      status.addEventListener('change', () =>
        run(() =>
          api(`/api/tasks/${task.id}`, {
            method: 'PATCH',
            body: { status: status.value },
          }),
        ),
      );

      // Delete task
      const remove = element('button', 'Delete', 'secondary');
      remove.type = 'button';

      remove.addEventListener('click', () =>
        run(() => api(`/api/tasks/${task.id}`, { method: 'DELETE' })),
      );

      item.append(text, edit, status, remove);
      return item;
    }),
  );

  if (!tasks.length) {
    $('#task-list').append(element('li', 'No tasks to show.', 'empty'));
  }
}

async function refresh() {
  const filter = $('#filter').value;

  const [summary, members, tasks] = await Promise.all([
    api('/api/dashboard'),
    api('/api/members'),
    api(filter ? `/api/tasks?status=${encodeURIComponent(filter)}` : '/api/tasks'),
  ]);

  renderDashboard(summary);
  renderMembers(members);
  renderTasks(tasks, members);
}

function handleForm(selector, path) {
  const form = $(selector);

  form.addEventListener('submit', (event) => {
    event.preventDefault();

    run(async () => {
      await api(path, {
        method: 'POST',
        body: Object.fromEntries(new FormData(form)),
      });

      form.reset();
    });
  });
}

async function showBuildInfo() {
  try {
    const health = await api('/health');

    $('#build-info').textContent =
      `Version ${health.version} · built by ${health.builtBy} · ${health.environment}`;
  } catch {
    $('#build-info').textContent = 'Version information is not available.';
  }
}

handleForm('#task-form', '/api/tasks');
handleForm('#member-form', '/api/members');

$('#filter').addEventListener('change', () => run(async () => {}));

run(async () => {});
showBuildInfo();
