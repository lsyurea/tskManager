import SearchDetails from './SearchDetails';
import { useState } from 'react';
import PropTypes from 'prop-types';
import './SearchResultList.css';

function SearchResultList({ results = [], loading = false, error = null, onRetry }) {
    const [moduleDetails, setModuleDetails] = useState(null);
    const safeResults = Array.isArray(results) ? results : [];

    const handleSubmit = (module) => () => {
        setModuleDetails(module);
    }

    return (
        <div className="search-result-list">
            {moduleDetails ? (
                <SearchDetails result={moduleDetails} setModuleDetails={setModuleDetails} toAdd={true} />
            ) : loading ? (
                <div className="search-list-status" role="status" aria-live="polite">
                    <span className="search-spinner" aria-hidden="true" />
                    <p>Loading modules...</p>
                </div>
            ) : error ? (
                <div className="search-list-error" role="alert">
                    <p>{error}</p>
                    {onRetry && (
                        <button type="button" className="search-retry-btn" onClick={onRetry}>
                            Retry
                        </button>
                    )}
                </div>
            ) : safeResults.length === 0 ? (
                <div className="search-list-empty">
                    <p>No modules found.</p>
                </div>
            ) : (
                safeResults.map((result, index) => (
                    <div key={result.moduleCode || index} className="search-result">
                        <div onClick={handleSubmit(result)} className="search-result-title">
                            {result.moduleCode} : {result.title}
                        </div>
                    </div>
                ))
            )}
        </div>
    )
}

SearchResultList.propTypes = {
    results: PropTypes.array,
    loading: PropTypes.bool,
    error: PropTypes.string,
    onRetry: PropTypes.func,
}

export default SearchResultList;