import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

export function useTasks() {
  const { user } = useAuth();
  const [tasks, setTasks] = useState({ do: [], schedule: [], delegate: [], eliminate: [] });
  const [loading, setLoading] = useState(true);

  const fetchTasks = async () => {
    if (!user) {
      setTasks({ do: [], schedule: [], delegate: [], eliminate: [] });
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data, error } = await supabase
      .from('tasks')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) {
      console.error("Error fetching tasks:", error);
      setLoading(false);
      return;
    }

    const grouped = { do: [], schedule: [], delegate: [], eliminate: [] };
    data?.forEach(t => {
      // Ensure the quadrant is one of the 4 valid ones
      const q = t.quadrant || 'do';
      if (grouped[q]) {
        grouped[q].push({
          id: t.id,
          title: t.title,
          quadrant: q,
          due: t.due_date || 'Someday',
          done: t.is_done,
          created_at: t.created_at
        });
      }
    });
    setTasks(grouped);
    setLoading(false);
  };

  useEffect(() => {
    fetchTasks();
  }, [user]);

  const addTask = async (title, quadrant, due_date) => {
    if (!user) return;
    const newTask = {
      user_id: user.id,
      title,
      quadrant,
      due_date: due_date || null,
      is_done: false
    };
    
    const tempId = Date.now().toString();
    // Optimistic update
    setTasks(prev => {
      const q = quadrant || 'do';
      return {
        ...prev,
        [q]: [{ id: tempId, title, quadrant: q, due: due_date || 'Someday', done: false, created_at: new Date().toISOString() }, ...prev[q]]
      };
    });

    const { data, error } = await supabase.from('tasks').insert([newTask]).select();
    if (error) {
      console.error("Error adding task:", error);
      fetchTasks();
    } else if (data && data.length > 0) {
      // Replace optimistic tempId with real one
      setTasks(prev => {
        const newTasks = { ...prev };
        newTasks[quadrant] = newTasks[quadrant].map(t => t.id === tempId ? { ...t, id: data[0].id } : t);
        return newTasks;
      });
    }
  };

  const toggleTask = async (quadrant, id, currentStatus) => {
    if (!user) return;
    const newStatus = !currentStatus;
    
    // Optimistic update
    setTasks(prev => ({
      ...prev,
      [quadrant]: prev[quadrant].map(t => t.id === id ? { ...t, done: newStatus } : t)
    }));

    const { error } = await supabase.from('tasks').update({ is_done: newStatus }).eq('id', id);
    if (error) {
      console.error("Error toggling task:", error);
      fetchTasks(); 
    } else if (newStatus) {
      checkAndUpdateStreak();
    }
  };

  const checkAndUpdateStreak = async () => {
    try {
      const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single();
      if (!profile) return;
      
      const now = new Date();
      const todayStr = now.toISOString().split('T')[0];
      const lastStr = profile.last_completed_date || localStorage.getItem(`last_completed_${user.id}`);
      
      if (lastStr === todayStr) return; // already incremented today
      
      let newStreak = profile.streak || 0;
      if (lastStr) {
        const yesterday = new Date(now);
        yesterday.setDate(yesterday.getDate() - 1);
        if (lastStr === yesterday.toISOString().split('T')[0]) {
          newStreak += 1;
        } else {
          newStreak = 1;
        }
      } else {
        newStreak = 1;
      }
      
      localStorage.setItem(`last_completed_${user.id}`, todayStr);
      await supabase.from('profiles').update({ streak: newStreak, last_completed_date: todayStr }).eq('id', user.id);
    } catch (err) {
      console.warn('Streak logic failed, possibly missing last_completed_date in schema.', err);
    }
  };

  const deleteTask = async (quadrant, id) => {
    if (!user) return;
    
    // Optimistic update
    setTasks(prev => ({
      ...prev,
      [quadrant]: prev[quadrant].filter(t => t.id !== id)
    }));

    const { error } = await supabase.from('tasks').delete().eq('id', id);
    if (error) {
       console.error("Error deleting task:", error);
       fetchTasks();
    }
  };

  return { tasks, loading, addTask, toggleTask, deleteTask };
}
