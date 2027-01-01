import './SearchDetails.css'
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { addModule, fetchNUSModule, deleteModule } from '../../services/apiService';
import PropTypes from 'prop-types';

function SearchDetails({ result, setModuleDetails, toAdd }) {
    const [info, setInfo] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [retryCount, setRetryCount] = useState(0);
    const navigate = useNavigate();

    const moduleCode = result?.moduleCode;

    useEffect(() => {
        let isCancelled = false;

        const loadModuleDetails = async () => {
            if (!moduleCode) {
                setInfo(null);
                setError('Unable to load module details: missing module code.');
                setLoading(false);
                return;
            }

            setLoading(true);
            setError(null);
            setInfo(null);

            try {
                const fetchedInfo = await fetchNUSModule(moduleCode);
                if (isCancelled) return;

                if (fetchedInfo && typeof fetchedInfo === 'object' && !Array.isArray(fetchedInfo)) {
                    setInfo(fetchedInfo);
                } else {
                    setInfo(null);
                    setError(`Failed to load details for ${moduleCode}. Please try again.`);
                }
            } catch {
                if (isCancelled) return;
                setInfo(null);
                setError(`Failed to load details for ${moduleCode}. Please try again.`);
            } finally {
                if (!isCancelled) {
                    setLoading(false);
                }
            }
        };

        loadModuleDetails();

        return () => {
            isCancelled = true;
        };
    }, [moduleCode, retryCount]);

    const handleBack = () => {
        setModuleDetails(null);
    }

    const handleRetry = (e) => {
        e.stopPropagation();
        setRetryCount((count) => count + 1);
    }

    const handleAdd = async (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (sessionStorage.getItem('token') === null) {
            alert('Please login to add module to your list!')
            navigate('/login')
        } else {
            // add module to user's list
            addModule(result.moduleCode)
            navigate('/module')
        }
    }

    const handleDelete = async (e) => {
        e.preventDefault();
        e.stopPropagation();

        // delete module
        deleteModule(result.moduleCode)
        navigate('/module')
    }

    const displayTitle = result?.title || info?.title;
    const headerText = displayTitle ? `${moduleCode} : ${displayTitle}` : moduleCode;

    if (loading) {
        return (
            <div className="search-result search-details-state">
                {headerText && <div className="des module">{headerText}</div>}
                <div className="search-details-status" role="status" aria-live="polite">
                    <span className="search-details-spinner" aria-hidden="true" />
                    <p>Loading module details...</p>
                </div>
                <div className="search-details-actions">
                    <button type="button" className="search-details-back-btn" onClick={handleBack}>
                        Back
                    </button>
                </div>
            </div>
        );
    }

    if (error || !info) {
        return (
            <div className="search-result search-details-state">
                {headerText && <div className="des module">{headerText}</div>}
                <div className="search-details-error" role="alert">
                    <p>{error || `Failed to load details for ${moduleCode}. Please try again.`}</p>
                    <div className="search-details-actions">
                        <button type="button" className="search-details-retry-btn" onClick={handleRetry}>
                            Retry
                        </button>
                        <button type="button" className="search-details-back-btn" onClick={handleBack}>
                            Back
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div onClick={handleBack} className="search-result">
            <div className="des module">{headerText}</div>

            <div className='des'>
                <h3>Description:</h3>
                <div className="result-description">{info.description}</div>
            </div>
            <div className='des'>
                <h3>Faculty:</h3>
                <div>{info.faculty}, {info.department}</div>
            </div>
            <div className='des'>
                <h3>Available in:</h3>
                {Array.isArray(info.semesterData) && info.semesterData.map((semester, index) => (
                    <div key={semester.semester ?? index}>Semester {semester.semester}</div>
                ))}
            </div>
            <div className='des'>
                <h3>Number of Modular Credit: </h3>
                <div className="mc">{info.moduleCredit} MCs</div>
            </div>
            {Array.isArray(info.workload) && <div className='des'>
                <h3>Workload per week: </h3>
                <div>Lectures: {info.workload[0]}h</div>
                <div>Tutorials: {info.workload[1]}h</div>
                <div>Lab: {info.workload[2]}h</div>
                <div>Project Work: {info.workload[3]}h</div>
                <div>Preparation for class: {info.workload[4]}h</div>
            </div>}
            <div className='des'>
                <h3>Finals Exam Dates: </h3>
                {Array.isArray(info.semesterData) && info.semesterData.map((semester, index) => (
                    <div key={semester.semester ?? index}>For Semester {semester.semester}: {new Date(semester.examDate).toDateString()}</div>
                ))}
            </div>
            <div className='des'>
                <h3>Prerequisite: </h3>
                <div className="prerequisite">{info.prerequisite}</div>
            </div>
            <div className='des'>
                <h3>Preclusion: </h3>
                <div className="preclusion">{info.preclusion}</div>
            </div>

            {toAdd && <button type="button" onClick={handleAdd} className='des'>Add to profile</button>}
            {!toAdd && <button type="button" onClick={handleDelete} className='des'>Delete from profile</button>}
        </div>
    )
}

// can include validation for propTypes
SearchDetails.propTypes = {
    result: PropTypes.object.isRequired,
    setModuleDetails: PropTypes.func.isRequired,
    toAdd: PropTypes.bool.isRequired,
}

export default SearchDetails;