import { supabase } from "./SupabaseClient"
import { TodoStorageUpdate, ModuleStorageUpdate, CalendarStorageUpdate } from "./apiUpdateService.jsx";

// set todolist api
// fetch based on user id
const user = () => {
    const token = sessionStorage.getItem('token');
    if (!token) return null;
    try {
        return JSON.parse(token)?.user ?? null;
    } catch {
        return null;
    }
};

const readCachedTodos = () => {
    const raw = sessionStorage.getItem('todos');
    if (!raw) return [];
    try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
};

// make use of session storage to optimise performance
export const fetchTodo = async () => {
    if (!user()) {console.log('User not login'); return;}
    if (!sessionStorage.getItem('todos')) {
        await TodoStorageUpdate();
    }
    return readCachedTodos();
}

// delete
export const deleteTodo = async (id) => {
    if (!user() || id == null) {
        return { error: new Error('Unable to delete todo without a valid id') };
    }
    try {
        const { error } = await supabase
            .from('todos')
            .delete()
            .match({ id });

        if (error) {
            console.log(error);
            return { error };
        }

        const cached = readCachedTodos().filter((todo) => todo.id !== id);
        sessionStorage.setItem('todos', JSON.stringify(cached));
        return { error: null };
    } catch (error) {
        console.log(error);
        return { error };
    }
}

// delete all
export const deleteAllTodo = async () => {
    const currentUser = user();
    if (!currentUser) {
        return { error: new Error('User not logged in') };
    }
    try {
        const { error } = await supabase
            .from('todos')
            .delete()
            .match({ user_id: currentUser.id });

        if (error) {
            console.log(error);
            return { error };
        }

        sessionStorage.setItem('todos', JSON.stringify([]));
        return { error: null };
    } catch (error) {
        console.log(error);
        return { error };
    }
}

// create
export const addTodo = async (newTodo) => {
    const currentUser = user();
    if (!currentUser) {
        console.log('User not login');
        return { data: null, error: new Error('User not logged in') };
    }

    // if newTodo is empty, don't add it
    if (newTodo.trim() === '') return { data: null, error: null };

    // add newTodo to database and return the inserted row with its real id
    const val = { user_id: currentUser.id, task: newTodo };
    try {
        const { data, error } = await supabase
            .from('todos')
            .insert(val)
            .select()
            .single();

        if (error || !data || data.id == null) {
            const resolvedError = error || new Error('Failed to create todo');
            console.log(resolvedError);
            return { data: null, error: resolvedError };
        }

        const cached = readCachedTodos().filter((todo) => todo.id !== data.id);
        sessionStorage.setItem('todos', JSON.stringify([data, ...cached]));
        return { data, error: null };
    } catch (error) {
        console.log(error);
        return { data: null, error };
    }
}

// update
export const updateTodo = async (id, task) => {
    if (!user() || id == null) {
        return { error: new Error('Unable to update todo without a valid id') };
    }
    try {
        const { error } = await supabase
            .from('todos')
            .update({ task })
            .match({ id });

        if (error) {
            console.log(error);
            return { error };
        }

        const curVal = readCachedTodos().map((val) => (
            val.id === id ? { ...val, task } : val
        ));
        sessionStorage.setItem('todos', JSON.stringify(curVal));
        return { error: null };
    } catch (error) {
        console.log(error);
        return { error };
    }
}

// set calendar api

export const fetchCalendarEvent = async () => {
    if (!user()) return
    if (!sessionStorage.getItem('events')) {
        await CalendarStorageUpdate();
    }
    let res = sessionStorage.getItem('events');
    res = JSON.parse(res);
    return res;
  }

export const addEvent = async (title, startDate, endDate) => {
    if (!user()) return
    const newEvent =  {
        title: title,
        start: startDate,
        end: endDate,
    }
    sessionStorage.setItem('events', JSON.stringify([newEvent, ...JSON.parse(sessionStorage.getItem('events'))]));
    newEvent.user_id = user().id;
    newEvent.start = newEvent.start.toISOString();
    newEvent.end = newEvent.end.toISOString();
    const { error } = await supabase.from('events').insert(newEvent);
    if (error) {
        alert(error);
    } 
};

// set modules api
export const fetchModule = async () => {
    if (!user()) {console.log('User not login'); return;}
   
    if (!sessionStorage.getItem('modules')) {
        await ModuleStorageUpdate();
    }
    let res = sessionStorage.getItem('modules');
    res = JSON.parse(res);
    return res;
}

// export const fetchModuleCode = async (moduleCode) => {
//     if (!user()) {console.log('User not login'); return;}
//     const { data, error } = await supabase
//     .from('modules')
//     .select('*')
//     .eq('user_id', user().id)
//     .eq('module_name', moduleCode)

//     if (error) {
//         console.log(error)
//     }
//     return data;
// }

export const addModule = async (module) => {
    if (!user()) {console.log('User not login'); return;}

    // if newTodo is empty, don't add it
    if (module.trim() === '') return;
    const val = { user_id: user().id, module_name: module }
    const prevVal = JSON.parse(sessionStorage.getItem('modules'));
    for (let i = 0; i < prevVal.length; i++) {
        if (prevVal[i].module_name === module) {
            alert('Module already exists')
            return;
        }
    }

    sessionStorage.setItem('modules', JSON.stringify([val, ...prevVal]));
    console.log("item added", module)
    
    // add newModules to database
    const { error } = await supabase
    .from('modules')
    .insert(val)

    if (error) {
        console.log(error)
    } 
}

export const deleteModule = async (module) => {
    if (!user()) return
    const prevVal = JSON.parse(sessionStorage.getItem('modules'));
    const curVal = prevVal.filter((val) => {return val.module_name !== module});
    const newVal = JSON.stringify(curVal);
    sessionStorage.setItem('modules', newVal);
    const { error } = await supabase
    .from('modules')
    .delete()
    .match({ module_name: module, user_id: user().id })

    if (error) {
        console.log(error)
    }
}

// NUS mods api

const apiUrl = 'https://api.nusmods.com/v2/';
let currentYear = new Date().getFullYear();
currentYear = new Date().getMonth() < 6 ? currentYear - 1 : currentYear; // if month is before july, then it is still the previous year
// const currentSemester = new Date().getMonth() < 6 ? 1 : 2;
const stringYear = `${currentYear}-${currentYear + 1}`;

export const fetchNUSModule = async (moduleCode) => {
    if (!moduleCode) {
        return null;
    }

    try {
        const response = await fetch(`${apiUrl}${stringYear}/modules/${encodeURIComponent(moduleCode)}.json`);
        if (!response.ok) {
            throw new Error('Network response was not ok.');
        }
        const moduleInfo = await response.json();
        if (!moduleInfo || typeof moduleInfo !== 'object' || Array.isArray(moduleInfo)) {
            throw new Error('Invalid module details response.');
        }
        return moduleInfo;
    } catch (error) {
        console.error('Error fetching module details:', error);
        return null;
    }
}

export const fetchAllNUSModules = async () => {
    try {
        const response = await fetch(`${apiUrl}${stringYear}/moduleList.json`);
        if (!response.ok) {
            throw new Error('Network response was not ok.');
        }
        const modules = await response.json();
        if (!Array.isArray(modules)) {
            throw new Error('Invalid module list response.');
        }
        return modules;
    } catch (error) {
        console.error('Error fetching modules:', error);
        return null;
    }
}