import './SearchBar.css'
import { FaSearch } from 'react-icons/fa'
import { useState, useEffect, useMemo } from 'react'
import PropTypes from 'prop-types'
import { fetchAllNUSModules } from '../../services/apiService'

const LOAD_MODULES_ERROR = 'Failed to load modules from NUSMods. Please check your connection and try again.'

function SearchBar({ setResults, onLoadingChange, onErrorChange, retryCount = 0 }) {
    const [prefix, setPrefix] = useState('')
    const [modules, setModules] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState(null)
    const [internalRetryCount, setInternalRetryCount] = useState(0)

    const isStatusDelegated = Boolean(onLoadingChange || onErrorChange)

    useEffect(() => {
        let isCancelled = false

        const loadModules = async () => {
            setLoading(true)
            setError(null)

            try {
                const fetchedModules = await fetchAllNUSModules()
                if (isCancelled) return

                if (Array.isArray(fetchedModules)) {
                    setModules(fetchedModules)
                } else {
                    setModules([])
                    setError(LOAD_MODULES_ERROR)
                }
            } catch {
                if (isCancelled) return
                setModules([])
                setError(LOAD_MODULES_ERROR)
            } finally {
                if (!isCancelled) {
                    setLoading(false)
                }
            }
        }

        loadModules()

        return () => {
            isCancelled = true
        }
    }, [retryCount, internalRetryCount])

    useEffect(() => {
        onLoadingChange?.(loading)
    }, [loading, onLoadingChange])

    useEffect(() => {
        onErrorChange?.(error)
    }, [error, onErrorChange])

    const filteredModules = useMemo(() => {
        const normalizedPrefix = prefix.trim().toLowerCase()
        if (!normalizedPrefix) {
            return modules
        }
        return modules.filter((module) => (
            typeof module?.moduleCode === 'string' &&
            module.moduleCode.toLowerCase().startsWith(normalizedPrefix)
        ))
    }, [modules, prefix])

    useEffect(() => {
        setResults(filteredModules)
    }, [filteredModules, setResults])

    const handleChange = (value) => {
        setPrefix(value)
    }

    const handleRetry = () => {
        setInternalRetryCount((count) => count + 1)
    }

    return (
        <div className="search-bar-root">
            <div className="search-wrapper">
                <FaSearch id="search-icon" />
                <input
                    className="search"
                    type="text"
                    placeholder="Type to search..."
                    value={prefix}
                    onChange={(e) => handleChange(e.target.value)}
                />
            </div>
            {!isStatusDelegated && loading && (
                <div className="search-bar-status" role="status" aria-live="polite">
                    <span className="search-bar-spinner" aria-hidden="true" />
                    <span>Loading modules...</span>
                </div>
            )}
            {!isStatusDelegated && !loading && error && (
                <div className="search-bar-error" role="alert">
                    <span>{error}</span>
                    <button type="button" className="search-bar-retry-btn" onClick={handleRetry}>
                        Retry
                    </button>
                </div>
            )}
        </div>
    )
}

SearchBar.propTypes = {
    setResults: PropTypes.func.isRequired,
    onLoadingChange: PropTypes.func,
    onErrorChange: PropTypes.func,
    retryCount: PropTypes.number,
}

export default SearchBar