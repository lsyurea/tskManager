import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Home from '../home/Home';
import SearchBar from './SearchBar';
import SearchResultList from '../searchresultlist/SearchResultList';
import SearchDetails from '../searchresultlist/SearchDetails';
import * as apiService from '../../services/apiService';

vi.mock('../../services/SupabaseClient', () => ({
  supabase: {},
}));

const sampleModules = [
  { moduleCode: 'CS1010', title: 'Programming Methodology' },
  { moduleCode: 'CS2030S', title: 'Programming Methodology II' },
  { moduleCode: 'MA1521', title: 'Calculus for Computing' },
];

const sampleModuleDetails = {
  moduleCode: 'CS1010',
  title: 'Programming Methodology',
  description: 'Introduces the fundamental concepts of problem solving by computing.',
  faculty: 'Computing',
  department: 'Computer Science',
  moduleCredit: '4',
  semesterData: [{ semester: 1, examDate: '2026-11-25T05:00:00.000Z' }],
  workload: [2, 1, 2, 3, 2],
  prerequisite: 'None',
  preclusion: 'CS1010S',
};

describe('Module search (Home + SearchBar + SearchResultList)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows a loading state while fetching modules and fetches once via useEffect', async () => {
    let resolveModules;
    const fetchSpy = vi.spyOn(apiService, 'fetchAllNUSModules').mockImplementation(
      () => new Promise((resolve) => {
        resolveModules = resolve;
      })
    );

    render(
      <MemoryRouter>
        <Home />
      </MemoryRouter>
    );

    expect(screen.getByRole('status')).toHaveTextContent('Loading modules...');
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // Typing while loading should not trigger extra fetches or crash
    const input = screen.getByPlaceholderText('Type to search...');
    fireEvent.change(input, { target: { value: 'CS10' } });
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    resolveModules(sampleModules);

    expect(await screen.findByText('CS1010 : Programming Methodology')).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.queryByText('MA1521 : Calculus for Computing')).not.toBeInTheDocument();
  });

  it('does not crash when fetchAllNUSModules returns null, allows typing, and recovers on retry', async () => {
    const fetchSpy = vi
      .spyOn(apiService, 'fetchAllNUSModules')
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(sampleModules);

    render(
      <MemoryRouter>
        <Home />
      </MemoryRouter>
    );

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Failed to load modules from NUSMods');
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // Typing after API failure must not throw TypeError on null modules
    const input = screen.getByPlaceholderText('Type to search...');
    fireEvent.change(input, { target: { value: 'CS20' } });
    expect(input.value).toBe('CS20');
    expect(screen.getByRole('alert')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByText('CS2030S : Programming Methodology II')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByText('CS1010 : Programming Methodology')).not.toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it('shows an error alert with retry when fetchAllNUSModules rejects', async () => {
    vi.spyOn(apiService, 'fetchAllNUSModules').mockRejectedValueOnce(new Error('offline'));

    render(
      <MemoryRouter>
        <Home />
      </MemoryRouter>
    );

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Failed to load modules from NUSMods');
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });

  it('shows an empty message when no modules match the search query', async () => {
    vi.spyOn(apiService, 'fetchAllNUSModules').mockResolvedValueOnce(sampleModules);

    render(
      <MemoryRouter>
        <Home />
      </MemoryRouter>
    );

    expect(await screen.findByText('CS1010 : Programming Methodology')).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText('Type to search...'), {
      target: { value: 'ZZZZ' },
    });

    expect(await screen.findByText('No modules found.')).toBeInTheDocument();
  });

  it('renders SearchResultList safely if results is null', () => {
    render(
      <MemoryRouter>
        <SearchResultList results={null} />
      </MemoryRouter>
    );

    expect(screen.getByText('No modules found.')).toBeInTheDocument();
  });

  it('supports standalone SearchBar with loading, error, retry, and never emits null results', async () => {
    vi.spyOn(apiService, 'fetchAllNUSModules')
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(sampleModules);
    const setResults = vi.fn();

    render(<SearchBar setResults={setResults} />);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Failed to load modules from NUSMods');
    for (const [arg] of setResults.mock.calls) {
      expect(Array.isArray(arg)).toBe(true);
    }

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() => {
      expect(setResults).toHaveBeenLastCalledWith(sampleModules);
    });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('handles selecting a module from Home when details fail, retrying, and returning to results', async () => {
    vi.spyOn(apiService, 'fetchAllNUSModules').mockResolvedValueOnce(sampleModules);
    vi.spyOn(apiService, 'fetchNUSModule')
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(sampleModuleDetails);

    render(
      <MemoryRouter>
        <Home />
      </MemoryRouter>
    );

    fireEvent.click(await screen.findByText('CS1010 : Programming Methodology'));

    expect(await screen.findByRole('alert')).toHaveTextContent('Failed to load details for CS1010');

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText(sampleModuleDetails.description)).toBeInTheDocument();

    fireEvent.click(screen.getByText('CS1010 : Programming Methodology'));
    expect(await screen.findByText('MA1521 : Calculus for Computing')).toBeInTheDocument();
  });
});

describe('SearchDetails', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows a loading state while fetching module details and renders details on success', async () => {
    let resolveDetails;
    const fetchSpy = vi.spyOn(apiService, 'fetchNUSModule').mockImplementation(
      () => new Promise((resolve) => {
        resolveDetails = resolve;
      })
    );
    const setModuleDetails = vi.fn();

    render(
      <MemoryRouter>
        <SearchDetails
          result={sampleModules[0]}
          setModuleDetails={setModuleDetails}
          toAdd={true}
        />
      </MemoryRouter>
    );

    expect(screen.getByRole('status')).toHaveTextContent('Loading module details...');
    expect(screen.getByRole('button', { name: 'Back' })).toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(fetchSpy).toHaveBeenCalledWith('CS1010');

    resolveDetails(sampleModuleDetails);

    expect(await screen.findByText(sampleModuleDetails.description)).toBeInTheDocument();
    expect(screen.getByText('4 MCs')).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('shows an error alert with retry and back controls when fetchNUSModule fails, then recovers on retry', async () => {
    const fetchSpy = vi
      .spyOn(apiService, 'fetchNUSModule')
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(sampleModuleDetails);
    const setModuleDetails = vi.fn();

    render(
      <MemoryRouter>
        <SearchDetails
          result={sampleModules[0]}
          setModuleDetails={setModuleDetails}
          toAdd={true}
        />
      </MemoryRouter>
    );

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Failed to load details for CS1010');
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByText(sampleModuleDetails.description)).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(setModuleDetails).not.toHaveBeenCalled();
  });

  it('allows navigating back during loading or error states', async () => {
    vi.spyOn(apiService, 'fetchNUSModule').mockResolvedValueOnce(null);
    const setModuleDetails = vi.fn();

    render(
      <MemoryRouter>
        <SearchDetails
          result={{ moduleCode: 'CS1010' }}
          setModuleDetails={setModuleDetails}
          toAdd={false}
        />
      </MemoryRouter>
    );

    await screen.findByRole('alert');
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));

    expect(setModuleDetails).toHaveBeenCalledWith(null);
  });

  it('ignores stale responses when result.moduleCode changes before the previous request resolves', async () => {
    let resolveFirst;
    let resolveSecond;
    vi.spyOn(apiService, 'fetchNUSModule')
      .mockImplementationOnce(() => new Promise((resolve) => { resolveFirst = resolve; }))
      .mockImplementationOnce(() => new Promise((resolve) => { resolveSecond = resolve; }));
    const setModuleDetails = vi.fn();

    const { rerender } = render(
      <MemoryRouter>
        <SearchDetails
          result={sampleModules[0]}
          setModuleDetails={setModuleDetails}
          toAdd={true}
        />
      </MemoryRouter>
    );

    rerender(
      <MemoryRouter>
        <SearchDetails
          result={sampleModules[1]}
          setModuleDetails={setModuleDetails}
          toAdd={true}
        />
      </MemoryRouter>
    );

    resolveSecond({ ...sampleModuleDetails, moduleCode: 'CS2030S', title: 'Programming Methodology II', description: 'Object-oriented and functional programming.' });
    expect(await screen.findByText('Object-oriented and functional programming.')).toBeInTheDocument();

    resolveFirst(sampleModuleDetails);
    await waitFor(() => {
      expect(screen.getByText('Object-oriented and functional programming.')).toBeInTheDocument();
    });
    expect(screen.queryByText(sampleModuleDetails.description)).not.toBeInTheDocument();
  });
});

describe('NUSMods apiService helpers', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('returns null when fetchAllNUSModules encounters a network error or non-array payload', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new Error('network down')));
    expect(await apiService.fetchAllNUSModules()).toBeNull();

    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({ unexpected: true }),
    }));
    expect(await apiService.fetchAllNUSModules()).toBeNull();
    expect(errorSpy).toHaveBeenCalled();
  });

  it('returns null when fetchNUSModule gets a non-ok response or missing code', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await apiService.fetchNUSModule('')).toBeNull();

    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce({ ok: false }));
    expect(await apiService.fetchNUSModule('CS1010')).toBeNull();
    expect(errorSpy).toHaveBeenCalled();
  });
});
