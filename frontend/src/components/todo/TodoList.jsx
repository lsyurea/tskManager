import { useState, useEffect, useRef } from 'react'
import Todo from './Todo'
import { deleteTodo, updateTodo, addTodo, deleteAllTodo, fetchTodo } from '../../services/apiService'
import { useLocation } from 'react-router-dom'
import './TodoList.css'

const getUser = () => {
    const raw = sessionStorage.getItem('token');
    if (!raw) return null;
    try {
        return JSON.parse(raw)?.user ?? null;
    } catch {
        return null;
    }
};

const readCachedTodos = () => {
    const raw = sessionStorage.getItem('todos');
    if (raw === null) return null;
    try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
};

const createTempId = () => {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return `temp-${crypto.randomUUID()}`;
    }
    return `temp-${Date.now()}-${Math.random().toString(36).slice(2)}`;
};

function TodoList() {
    const [todos, setTodos] = useState([]);
    const [newTodo, setNewTodo] = useState('');
    const [error, setError] = useState('');
    const [isClearing, setIsClearing] = useState(false);
    const isMountedRef = useRef(true);

    const location = useLocation();

    useEffect(() => {
        isMountedRef.current = true;
        return () => {
            isMountedRef.current = false;
        };
    }, []);

    // Load cached todos or fetch them from the database if cache is missing
    useEffect(() => {
        let cancelled = false;
        const cached = readCachedTodos();
        if (cached !== null) {
            setTodos(cached);
            return;
        }

        if (!getUser()) {
            setTodos([]);
            return;
        }

        fetchTodo().then((fetched) => {
            if (!cancelled) {
                const next = Array.isArray(fetched) ? fetched : [];
                setTodos((prev) => {
                    const pendingOrNew = prev.filter(
                        (todo) => todo.isPending || !next.some((item) => item.id === todo.id)
                    );
                    return [...pendingOrNew, ...next];
                });
            }
        });

        return () => {
            cancelled = true;
        };
    }, [location]);

    const hasPendingTodos = todos.some((todo) => todo.isPending);

    // create
    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!getUser()) return;

        // if newTodo is empty, don't add it
        if (newTodo.trim() === '') return;

        const taskText = newTodo;
        const tempId = createTempId();

        setError('');
        setNewTodo('');

        // Optimistically show the new todo with a temporary client id while waiting
        // for Supabase to return the real row id. Edit/delete stay blocked until then.
        setTodos((prev) => [
            { id: tempId, clientKey: tempId, task: taskText, isPending: true },
            ...prev,
        ]);

        const result = await addTodo(taskText);
        if (!isMountedRef.current) return;

        if (!result || result.error || !result.data || result.data.id == null) {
            setTodos((prev) => prev.filter((todo) => todo.id !== tempId));
            setNewTodo((current) => (current === '' ? taskText : current));
            setError(result?.error?.message || 'Unable to add todo. Please try again.');
            return;
        }

        const createdTodo = result.data;
        setTodos((prev) =>
            prev.map((todo) =>
                todo.id === tempId
                    ? { ...createdTodo, clientKey: tempId, isPending: false }
                    : todo
            )
        );
    };

    const handleDeleteAll = async (e) => {
        e.preventDefault();
        if (!getUser() || hasPendingTodos || isClearing) return;

        setError('');
        setIsClearing(true);
        const result = await deleteAllTodo();
        if (!isMountedRef.current) return;

        setIsClearing(false);
        if (result?.error) {
            setError(result.error.message || 'Unable to clear todos. Please try again.');
            return;
        }

        setTodos([]);
    };

    // to update the newTodo state
    const update = (e) => {
        setNewTodo(e.target.value);
    };

    if (!getUser()) {
        return (
            <div>Please log in to view and manage todos.</div>
        );
    }

    return (
        <div>
            <form className="todoForm" onSubmit={handleSubmit}>
                <input className="box" type="text" value={newTodo} onChange={update} placeholder="Add a new todo" />
                <button type="submit">Add Todo</button>
            </form>
            {error && (
                <p className="todo-error" role="alert">
                    {error}
                </p>
            )}
            <div className="todo-list">
                {todos.map((todo) => (
                    <Todo
                        key={todo.clientKey ?? todo.id}
                        todo={todo}
                        onDelete={deleteTodo}
                        onUpdate={updateTodo}
                        onError={setError}
                        setTodos={setTodos}
                    />
                ))}
            </div>
            <button type="button" onClick={handleDeleteAll} disabled={hasPendingTodos || isClearing}>
                Clear all
            </button>
        </div>
    );
}

export default TodoList
