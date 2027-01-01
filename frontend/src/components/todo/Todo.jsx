import './Todo.css'
import PropTypes from 'prop-types'
import { FaEdit, FaTrash } from 'react-icons/fa'
import { useState, useEffect, useRef } from 'react'
import { deleteTodo, updateTodo } from '../../services/apiService'

const Todo = ({ todo, setTodos, onDelete = deleteTodo, onUpdate = updateTodo, onError }) => {
    const [task, setTask] = useState(todo.task)
    const [edit, setEdit] = useState(false)
    const [isMutating, setIsMutating] = useState(false)
    const editingRef = useRef(false)
    const isMountedRef = useRef(true)

    useEffect(() => {
        isMountedRef.current = true
        return () => {
            isMountedRef.current = false
        }
    }, [])

    useEffect(() => {
        setTask(todo.task)
    }, [todo.task])

    const isBlocked = Boolean(todo.isPending) || isMutating

    const handleDelete = async () => {
        if (isBlocked) return

        onError?.('')
        setIsMutating(true)
        try {
            const result = await onDelete(todo.id)
            if (!isMountedRef.current) return

            if (result?.error) {
                setIsMutating(false)
                onError?.(result.error.message || 'Unable to delete todo. Please try again.')
                return
            }

            setTodos((prev) => prev.filter((t) => t.id !== todo.id))
        } catch (error) {
            if (!isMountedRef.current) return
            setIsMutating(false)
            onError?.(error?.message || 'Unable to delete todo. Please try again.')
        }
    }

    const handleUpdate = async () => {
        if (!editingRef.current || isBlocked) return
        editingRef.current = false

        const nextTask = task
        setEdit(false)

        if (nextTask.trim() === '' || nextTask === todo.task) {
            setTask(todo.task)
            return
        }

        const previousTask = todo.task
        onError?.('')
        setIsMutating(true)
        setTodos((prev) =>
            prev.map((t) => (t.id === todo.id ? { ...t, task: nextTask } : t))
        )

        try {
            const result = await onUpdate(todo.id, nextTask)
            if (!isMountedRef.current) return

            setIsMutating(false)
            if (result?.error) {
                setTodos((prev) =>
                    prev.map((t) => (t.id === todo.id ? { ...t, task: previousTask } : t))
                )
                setTask(previousTask)
                onError?.(result.error.message || 'Unable to update todo. Please try again.')
            }
        } catch (error) {
            if (!isMountedRef.current) return
            setIsMutating(false)
            setTodos((prev) =>
                prev.map((t) => (t.id === todo.id ? { ...t, task: previousTask } : t))
            )
            setTask(previousTask)
            onError?.(error?.message || 'Unable to update todo. Please try again.')
        }
    }

    const handleEdit = () => {
        if (isBlocked) return
        editingRef.current = true
        setTask(todo.task)
        setEdit(true)
    }

    const handleInputChange = (e) => {
        setTask(e.target.value)
    }

    const handleKeyDown = (e) => {
        if (e.key === 'Enter') {
            e.preventDefault()
            handleUpdate()
        } else if (e.key === 'Escape') {
            editingRef.current = false
            setTask(todo.task)
            setEdit(false)
        }
    }

    return (
        <div
            className={todo.isPending ? 'todo todo--pending' : 'todo'}
            aria-busy={todo.isPending ? 'true' : undefined}
        >
            {edit
                ? <input
                    type="text"
                    aria-label="Edit todo"
                    style={{ backgroundColor: 'rgba(48, 69, 68, 0.5)', width: '50%' }}
                    value={task}
                    onChange={handleInputChange}
                    onBlur={handleUpdate}
                    onKeyDown={handleKeyDown}
                    autoFocus
                />
                : <h3>{todo.task}</h3>}
            <div className="buttons">
                <button
                    type="button"
                    aria-label={`Delete ${todo.task}`}
                    onClick={handleDelete}
                    disabled={isBlocked}
                >
                    <FaTrash />
                </button>
                <button
                    type="button"
                    aria-label={`Edit ${todo.task}`}
                    onClick={handleEdit}
                    disabled={isBlocked}
                >
                    <FaEdit />
                </button>
            </div>
        </div>
    )
}

// good practice to include propType validation
Todo.propTypes = {
    todo: PropTypes.shape({
        id: PropTypes.oneOfType([PropTypes.number, PropTypes.string]).isRequired,
        task: PropTypes.string.isRequired,
        isPending: PropTypes.bool,
    }).isRequired,
    setTodos: PropTypes.func.isRequired,
    onDelete: PropTypes.func,
    onUpdate: PropTypes.func,
    onError: PropTypes.func,
};

export default Todo
