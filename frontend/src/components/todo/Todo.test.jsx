import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import Todo from './Todo';

vi.mock('../../services/SupabaseClient', () => ({
  supabase: {
    from: vi.fn(),
  },
}));

describe('Todo', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('disables edit and delete controls for pending items with temporary string ids without PropTypes warnings', () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const onDelete = vi.fn();
    const onUpdate = vi.fn();
    const setTodos = vi.fn();

    render(
      <Todo
        todo={{ id: 'temp-abc-123', task: 'Saving item', isPending: true }}
        setTodos={setTodos}
        onDelete={onDelete}
        onUpdate={onUpdate}
      />
    );

    const deleteBtn = screen.getByRole('button', { name: 'Delete Saving item' });
    const editBtn = screen.getByRole('button', { name: 'Edit Saving item' });
    expect(deleteBtn.disabled).toBe(true);
    expect(editBtn.disabled).toBe(true);

    fireEvent.click(deleteBtn);
    fireEvent.click(editBtn);

    expect(onDelete).not.toHaveBeenCalled();
    expect(onUpdate).not.toHaveBeenCalled();
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it('saves edits on Enter once and cancels cleanly on Escape', async () => {
    const onUpdate = vi.fn().mockResolvedValue({ error: null });
    const setTodos = vi.fn();

    render(
      <Todo
        todo={{ id: 15, task: 'Original task' }}
        setTodos={setTodos}
        onDelete={vi.fn()}
        onUpdate={onUpdate}
      />
    );

    // Escape cancels without calling onUpdate
    fireEvent.click(screen.getByRole('button', { name: 'Edit Original task' }));
    const escapeInput = screen.getByLabelText('Edit todo');
    fireEvent.change(escapeInput, { target: { value: 'Discarded edit' } });
    fireEvent.keyDown(escapeInput, { key: 'Escape' });
    expect(onUpdate).not.toHaveBeenCalled();

    // Enter commits once with real id
    fireEvent.click(screen.getByRole('button', { name: 'Edit Original task' }));
    const enterInput = screen.getByLabelText('Edit todo');
    fireEvent.change(enterInput, { target: { value: 'Updated task' } });
    fireEvent.keyDown(enterInput, { key: 'Enter' });

    await waitFor(() => {
      expect(onUpdate).toHaveBeenCalledTimes(1);
      expect(onUpdate).toHaveBeenCalledWith(15, 'Updated task');
    });
  });

  it('rolls back edits and reports an error when update fails', async () => {
    let state = [{ id: 15, task: 'Original task' }];
    const setTodos = vi.fn((updater) => {
      state = typeof updater === 'function' ? updater(state) : updater;
    });
    const onUpdate = vi.fn().mockResolvedValue({ error: { message: 'Update denied' } });
    const onError = vi.fn();

    render(
      <Todo
        todo={state[0]}
        setTodos={setTodos}
        onDelete={vi.fn()}
        onUpdate={onUpdate}
        onError={onError}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Edit Original task' }));
    const input = screen.getByLabelText('Edit todo');
    fireEvent.change(input, { target: { value: 'Bad edit' } });
    fireEvent.blur(input);

    await waitFor(() => {
      expect(onError).toHaveBeenCalledWith('Update denied');
    });
    expect(state).toEqual([{ id: 15, task: 'Original task' }]);
  });

  it('keeps the item and reports an error when delete fails', async () => {
    const setTodos = vi.fn();
    const onDelete = vi.fn().mockResolvedValue({ error: { message: 'Delete denied' } });
    const onError = vi.fn();

    render(
      <Todo
        todo={{ id: 15, task: 'Keep me' }}
        setTodos={setTodos}
        onDelete={onDelete}
        onUpdate={vi.fn()}
        onError={onError}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Delete Keep me' }));

    await waitFor(() => {
      expect(onError).toHaveBeenCalledWith('Delete denied');
    });
    expect(setTodos).not.toHaveBeenCalled();
  });
});
