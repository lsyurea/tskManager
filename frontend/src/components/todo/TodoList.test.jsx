import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import TodoList from './TodoList';
import { supabase } from '../../services/SupabaseClient';

vi.mock('../../services/SupabaseClient', () => ({
  supabase: {
    from: vi.fn(),
  },
}));

const MOCK_USER = { id: 'user-1', email: 'alice@example.test' };

function createDeferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function setupSupabaseMocks({
  insertHandler,
  deleteMatchHandler,
  updateMatchHandler,
  selectEqHandler,
} = {}) {
  const singleMock = vi.fn(
    insertHandler ||
      (async () => ({
        data: { id: 42, user_id: MOCK_USER.id, task: 'New task' },
        error: null,
      }))
  );
  const selectAfterInsertMock = vi.fn(() => ({ single: singleMock }));
  const insertMock = vi.fn(() => ({ select: selectAfterInsertMock }));

  const deleteMatchMock = vi.fn(
    deleteMatchHandler || (async () => ({ error: null }))
  );
  const deleteMock = vi.fn(() => ({ match: deleteMatchMock }));

  const updateMatchMock = vi.fn(
    updateMatchHandler || (async () => ({ error: null }))
  );
  const updateMock = vi.fn(() => ({ match: updateMatchMock }));

  const selectEqMock = vi.fn(
    selectEqHandler || (async () => ({ data: [], error: null }))
  );
  const selectMock = vi.fn(() => ({ eq: selectEqMock }));

  supabase.from.mockImplementation(() => ({
    insert: insertMock,
    delete: deleteMock,
    update: updateMock,
    select: selectMock,
  }));

  return {
    insertMock,
    selectAfterInsertMock,
    singleMock,
    deleteMock,
    deleteMatchMock,
    updateMock,
    updateMatchMock,
    selectMock,
    selectEqMock,
  };
}

function seedSession(todos) {
  sessionStorage.setItem('token', JSON.stringify({ user: MOCK_USER }));
  if (todos !== undefined) {
    sessionStorage.setItem('todos', JSON.stringify(todos));
  }
}

function renderTodoList() {
  return render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <TodoList />
    </MemoryRouter>
  );
}

describe('TodoList', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.resetAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('stores the real database id on add and targets it on immediate delete without hitting existing records', async () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    seedSession([
      { id: 1, user_id: MOCK_USER.id, task: 'Existing 1' },
      { id: 2, user_id: MOCK_USER.id, task: 'Existing 2' },
    ]);
    const mocks = setupSupabaseMocks({
      insertHandler: async () => ({
        data: { id: 42, user_id: MOCK_USER.id, task: 'Buy milk' },
        error: null,
      }),
    });

    renderTodoList();

    fireEvent.change(screen.getByPlaceholderText('Add a new todo'), {
      target: { value: 'Buy milk' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add Todo' }));

    const deleteNewBtn = await screen.findByRole('button', { name: 'Delete Buy milk' });
    await waitFor(() => expect(deleteNewBtn.disabled).toBe(false));

    expect(mocks.insertMock).toHaveBeenCalledWith({
      user_id: MOCK_USER.id,
      task: 'Buy milk',
    });
    expect(mocks.selectAfterInsertMock).toHaveBeenCalled();
    expect(mocks.singleMock).toHaveBeenCalled();

    const cachedAfterAdd = JSON.parse(sessionStorage.getItem('todos'));
    expect(cachedAfterAdd[0]).toEqual({
      id: 42,
      user_id: MOCK_USER.id,
      task: 'Buy milk',
    });

    fireEvent.click(deleteNewBtn);

    await waitFor(() => {
      expect(screen.queryByText('Buy milk')).not.toBeInTheDocument();
    });

    expect(mocks.deleteMatchMock).toHaveBeenCalledWith({ id: 42 });
    expect(screen.getByText('Existing 1')).toBeInTheDocument();
    expect(screen.getByText('Existing 2')).toBeInTheDocument();

    const cachedAfterDelete = JSON.parse(sessionStorage.getItem('todos'));
    expect(cachedAfterDelete.map((t) => t.id)).toEqual([1, 2]);
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it('edits a newly added todo using its real database id instead of todos.length', async () => {
    seedSession([
      { id: 1, user_id: MOCK_USER.id, task: 'Existing 1' },
      { id: 2, user_id: MOCK_USER.id, task: 'Existing 2' },
    ]);
    const mocks = setupSupabaseMocks({
      insertHandler: async () => ({
        data: { id: 77, user_id: MOCK_USER.id, task: 'Draft task' },
        error: null,
      }),
    });

    renderTodoList();

    fireEvent.change(screen.getByPlaceholderText('Add a new todo'), {
      target: { value: 'Draft task' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add Todo' }));

    const editBtn = await screen.findByRole('button', { name: 'Edit Draft task' });
    await waitFor(() => expect(editBtn.disabled).toBe(false));

    fireEvent.click(editBtn);
    const editInput = screen.getByLabelText('Edit todo');
    fireEvent.change(editInput, { target: { value: 'Renamed task' } });
    fireEvent.blur(editInput);

    await waitFor(() => {
      expect(mocks.updateMock).toHaveBeenCalledWith({ task: 'Renamed task' });
      expect(mocks.updateMatchMock).toHaveBeenCalledWith({ id: 77 });
    });

    expect(screen.getByText('Renamed task')).toBeInTheDocument();
    expect(screen.getByText('Existing 2')).toBeInTheDocument();

    const cached = JSON.parse(sessionStorage.getItem('todos'));
    expect(cached).toEqual([
      { id: 77, user_id: MOCK_USER.id, task: 'Renamed task' },
      { id: 1, user_id: MOCK_USER.id, task: 'Existing 1' },
      { id: 2, user_id: MOCK_USER.id, task: 'Existing 2' },
    ]);
  });

  it('blocks edit, delete, and clear all while insert is pending and enables them once the real id returns', async () => {
    const deferred = createDeferred();
    seedSession([{ id: 2, user_id: MOCK_USER.id, task: 'Existing 2' }]);
    const mocks = setupSupabaseMocks({
      insertHandler: () => deferred.promise,
    });

    renderTodoList();

    fireEvent.change(screen.getByPlaceholderText('Add a new todo'), {
      target: { value: 'In-flight task' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add Todo' }));

    expect(screen.getByText('In-flight task')).toBeInTheDocument();
    const pendingDeleteBtn = screen.getByRole('button', { name: 'Delete In-flight task' });
    const pendingEditBtn = screen.getByRole('button', { name: 'Edit In-flight task' });
    const clearAllBtn = screen.getByRole('button', { name: 'Clear all' });
    const existingDeleteBtn = screen.getByRole('button', { name: 'Delete Existing 2' });

    expect(pendingDeleteBtn.disabled).toBe(true);
    expect(pendingEditBtn.disabled).toBe(true);
    expect(clearAllBtn.disabled).toBe(true);
    expect(existingDeleteBtn.disabled).toBe(false);

    // Cached todos must not contain an unpersisted id-less item while insert is pending
    expect(JSON.parse(sessionStorage.getItem('todos'))).toEqual([
      { id: 2, user_id: MOCK_USER.id, task: 'Existing 2' },
    ]);

    fireEvent.click(pendingDeleteBtn);
    fireEvent.click(pendingEditBtn);
    expect(mocks.deleteMock).not.toHaveBeenCalled();
    expect(mocks.updateMock).not.toHaveBeenCalled();

    deferred.resolve({
      data: { id: 99, user_id: MOCK_USER.id, task: 'In-flight task' },
      error: null,
    });

    await waitFor(() => {
      expect(pendingDeleteBtn.disabled).toBe(false);
      expect(pendingEditBtn.disabled).toBe(false);
      expect(clearAllBtn.disabled).toBe(false);
    });

    fireEvent.click(pendingDeleteBtn);
    await waitFor(() => expect(mocks.deleteMatchMock).toHaveBeenCalledWith({ id: 99 }));
  });

  it('preserves the real id in sessionStorage after navigating away and back', async () => {
    seedSession([{ id: 5, user_id: MOCK_USER.id, task: 'Saved earlier' }]);
    const mocks = setupSupabaseMocks({
      insertHandler: async () => ({
        data: { id: 88, user_id: MOCK_USER.id, task: 'Persisted task' },
        error: null,
      }),
    });

    const { unmount } = renderTodoList();

    fireEvent.change(screen.getByPlaceholderText('Add a new todo'), {
      target: { value: 'Persisted task' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add Todo' }));

    const deleteBtn = await screen.findByRole('button', { name: 'Delete Persisted task' });
    await waitFor(() => expect(deleteBtn.disabled).toBe(false));

    // Simulate navigating away and back to TodoList
    unmount();
    renderTodoList();

    const reloadedDeleteBtn = screen.getByRole('button', { name: 'Delete Persisted task' });
    expect(reloadedDeleteBtn.disabled).toBe(false);
    fireEvent.click(reloadedDeleteBtn);

    await waitFor(() => expect(mocks.deleteMatchMock).toHaveBeenCalledWith({ id: 88 }));
  });

  it('handles concurrent adds cleanly without duplicate keys even when inserts resolve out of order', async () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const firstDeferred = createDeferred();
    const secondDeferred = createDeferred();
    let callCount = 0;

    seedSession([{ id: 1, user_id: MOCK_USER.id, task: 'Existing' }]);
    const mocks = setupSupabaseMocks({
      insertHandler: () => {
        callCount += 1;
        return callCount === 1 ? firstDeferred.promise : secondDeferred.promise;
      },
    });

    renderTodoList();

    const input = screen.getByPlaceholderText('Add a new todo');
    const addBtn = screen.getByRole('button', { name: 'Add Todo' });

    fireEvent.change(input, { target: { value: 'First new' } });
    fireEvent.click(addBtn);
    fireEvent.change(input, { target: { value: 'Second new' } });
    fireEvent.click(addBtn);

    expect(screen.getByText('First new')).toBeInTheDocument();
    expect(screen.getByText('Second new')).toBeInTheDocument();

    // Resolve out of order
    secondDeferred.resolve({
      data: { id: 201, user_id: MOCK_USER.id, task: 'Second new' },
      error: null,
    });
    firstDeferred.resolve({
      data: { id: 200, user_id: MOCK_USER.id, task: 'First new' },
      error: null,
    });

    const deleteFirstBtn = screen.getByRole('button', { name: 'Delete First new' });
    const deleteSecondBtn = screen.getByRole('button', { name: 'Delete Second new' });
    await waitFor(() => {
      expect(deleteFirstBtn.disabled).toBe(false);
      expect(deleteSecondBtn.disabled).toBe(false);
    });

    fireEvent.click(deleteFirstBtn);
    await waitFor(() => expect(mocks.deleteMatchMock).toHaveBeenCalledWith({ id: 200 }));

    fireEvent.click(deleteSecondBtn);
    await waitFor(() => expect(mocks.deleteMatchMock).toHaveBeenCalledWith({ id: 201 }));

    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it('rolls back the optimistic item, restores input, and shows an error when insert fails', async () => {
    seedSession([{ id: 1, user_id: MOCK_USER.id, task: 'Existing' }]);
    setupSupabaseMocks({
      insertHandler: async () => ({
        data: null,
        error: { message: 'Database unavailable' },
      }),
    });

    renderTodoList();

    const input = screen.getByPlaceholderText('Add a new todo');
    fireEvent.change(input, { target: { value: 'Will fail' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add Todo' }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Database unavailable');
    expect(screen.queryByText('Will fail')).not.toBeInTheDocument();
    expect(input.value).toBe('Will fail');
    expect(JSON.parse(sessionStorage.getItem('todos'))).toEqual([
      { id: 1, user_id: MOCK_USER.id, task: 'Existing' },
    ]);
  });

  it('rolls back and never caches an item if insert throws or omits an id', async () => {
    seedSession([{ id: 1, user_id: MOCK_USER.id, task: 'Existing' }]);
    setupSupabaseMocks({
      insertHandler: async () => ({
        data: { user_id: MOCK_USER.id, task: 'Missing id row' },
        error: null,
      }),
    });

    renderTodoList();

    fireEvent.change(screen.getByPlaceholderText('Add a new todo'), {
      target: { value: 'Missing id row' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add Todo' }));

    await screen.findByRole('alert');
    expect(screen.queryByText('Missing id row')).not.toBeInTheDocument();
    expect(JSON.parse(sessionStorage.getItem('todos'))).toEqual([
      { id: 1, user_id: MOCK_USER.id, task: 'Existing' },
    ]);
  });

  it('loads from database safely when sessionStorage cache is initially empty and adds with real id', async () => {
    seedSession(undefined);
    const mocks = setupSupabaseMocks({
      selectEqHandler: async () => ({
        data: [{ id: 10, user_id: MOCK_USER.id, task: 'From server' }],
        error: null,
      }),
      insertHandler: async () => ({
        data: { id: 11, user_id: MOCK_USER.id, task: 'Added after load' },
        error: null,
      }),
    });

    renderTodoList();

    expect(await screen.findByText('From server')).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText('Add a new todo'), {
      target: { value: 'Added after load' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add Todo' }));

    const deleteBtn = await screen.findByRole('button', { name: 'Delete Added after load' });
    await waitFor(() => expect(deleteBtn.disabled).toBe(false));

    expect(JSON.parse(sessionStorage.getItem('todos')).map((t) => t.id)).toEqual([11, 10]);

    fireEvent.click(screen.getByRole('button', { name: 'Clear all' }));
    await waitFor(() => {
      expect(mocks.deleteMatchMock).toHaveBeenCalledWith({ user_id: MOCK_USER.id });
      expect(screen.queryByText('From server')).not.toBeInTheDocument();
      expect(screen.queryByText('Added after load')).not.toBeInTheDocument();
    });
    expect(JSON.parse(sessionStorage.getItem('todos'))).toEqual([]);
  });

  it('renders a login prompt safely when no session token is present', () => {
    renderTodoList();
    expect(screen.getByText('Please log in to view and manage todos.')).toBeInTheDocument();
  });
});
