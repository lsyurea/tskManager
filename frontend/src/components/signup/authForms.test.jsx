import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ChangePassword from '../changepassword/ChangePassword';
import SignUp from './SignUp';
import { supabase } from '../../services/SupabaseClient';

vi.mock('../../services/SupabaseClient', () => ({
  supabase: {
    auth: {
      signUp: vi.fn(),
      resetPasswordForEmail: vi.fn(),
    },
  },
}));

function fillSignUp() {
  fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'alice' } });
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'alice@example.test' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'short' } });
}

describe('SignUp', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows the error inline, keeps form values, and does not claim success', async () => {
    supabase.auth.signUp.mockResolvedValue({
      data: null,
      error: { message: 'Password should be at least 6 characters' },
    });
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
    render(<SignUp />);
    fillSignUp();

    fireEvent.click(screen.getByRole('button', { name: 'Sign up' }));

    const message = await screen.findByRole('alert');
    expect(message.textContent).toContain('Password should be at least 6 characters');
    expect(screen.getByLabelText('Username').value).toBe('alice');
    expect(screen.getByLabelText('Email').value).toBe('alice@example.test');
    expect(screen.getByLabelText('Password').value).toBe('short');
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it('disables submit while pending and clears fields only on success', async () => {
    let resolveSignUp;
    supabase.auth.signUp.mockReturnValue(
      new Promise((resolve) => {
        resolveSignUp = resolve;
      })
    );
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
    render(<SignUp />);
    fillSignUp();

    const button = screen.getByRole('button', { name: 'Sign up' });
    fireEvent.click(button);
    expect(button.disabled).toBe(true);

    resolveSignUp({ data: {}, error: null });
    await waitFor(() => expect(button.disabled).toBe(false));
    expect(alertSpy).toHaveBeenCalledWith('Check your email for the confirmation link!');
    expect(screen.getByLabelText('Username').value).toBe('');
  });

  it('shows a user-facing message when the request throws', async () => {
    supabase.auth.signUp.mockRejectedValue(new Error('network down'));
    render(<SignUp />);
    fillSignUp();

    fireEvent.click(screen.getByRole('button', { name: 'Sign up' }));

    const message = await screen.findByRole('alert');
    expect(message.textContent).toContain('Unable to sign up. Please try again.');
    expect(screen.getByLabelText('Email').value).toBe('alice@example.test');
  });
});

describe('ChangePassword', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows reset errors inline and keeps the email address', async () => {
    supabase.auth.resetPasswordForEmail.mockResolvedValue({
      data: null,
      error: { message: 'Email not confirmed' },
    });
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
    render(<ChangePassword />);
    fireEvent.change(screen.getByLabelText('Enter your current email:'), {
      target: { value: 'alice@example.test' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

    const message = await screen.findByRole('alert');
    expect(message.textContent).toContain('Email not confirmed');
    expect(screen.getByLabelText('Enter your current email:').value).toBe('alice@example.test');
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it('disables submit while the reset request is pending', async () => {
    let resolveReset;
    supabase.auth.resetPasswordForEmail.mockReturnValue(
      new Promise((resolve) => {
        resolveReset = resolve;
      })
    );
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
    render(<ChangePassword />);
    fireEvent.change(screen.getByLabelText('Enter your current email:'), {
      target: { value: 'alice@example.test' },
    });

    const button = screen.getByRole('button', { name: 'Submit' });
    fireEvent.click(button);
    expect(button.disabled).toBe(true);

    resolveReset({ data: {}, error: null });
    await waitFor(() => expect(button.disabled).toBe(false));
    expect(alertSpy).toHaveBeenCalledWith('Check your (junk) email for the password reset link!');
  });
});
