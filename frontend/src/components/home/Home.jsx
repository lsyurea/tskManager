import { useCallback, useState } from 'react'
import SearchBar from '../searchbar/SearchBar'
import SearchResultList from '../searchresultlist/SearchResultList'
import './Home.css';

function Home() {
    const [results, setResults] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState(null)
    const [retryCount, setRetryCount] = useState(0)

    const handleRetry = useCallback(() => {
        setRetryCount((count) => count + 1)
    }, [])

    return (
        <div className="home">
            <h1>Module Details</h1>
            <div className="search-bar-container">
                <SearchBar
                    setResults={setResults}
                    onLoadingChange={setLoading}
                    onErrorChange={setError}
                    retryCount={retryCount}
                />
            </div>

            <div className="search-result-list-container">
                <SearchResultList
                    results={results}
                    loading={loading}
                    error={error}
                    onRetry={handleRetry}
                />
            </div>
        </div>
    )
}

export default Home