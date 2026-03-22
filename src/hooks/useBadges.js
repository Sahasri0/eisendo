import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

export const STATIC_BADGES = [
  { key: "speed_runner", abbr: "SR", label: "Speed Runner", desc: "Cleared 5 Do tasks in one day" },
  { key: "planner", abbr: "PL", label: "Planner", desc: "Scheduled 10 future tasks" },
  { key: "seven_day_streak", abbr: "7D", label: "7-day Streak", desc: "Active 7 days in a row" },
  { key: "clean_desk", abbr: "CD", label: "Clean Desk", desc: "Eliminated 5 tasks" },
];

export function useBadges(tasks) {
  const { user, profile } = useAuth();
  const [earnedKeys, setEarnedKeys] = useState([]);

  useEffect(() => {
    if (user) loadEarnedBadges();
  }, [user]);

  const loadEarnedBadges = async () => {
    try {
      const { data, error } = await supabase
        .from('user_badges')
        .select('badge_key')
        .eq('user_id', user.id);
        
      if (!error && data) {
        setEarnedKeys(data.map(d => d.badge_key));
      }
    } catch (e) {
      console.error(e);
    }
  };

  const checkAndAwardBadges = async () => {
    if (!user || !tasks) return;

    const todayStr = new Date().toISOString().split('T')[0];
    const doToday = tasks.do?.filter(t => t.done && t.created_at?.startsWith(todayStr)).length || 0;
    const streak = profile?.streak || 0;
    const elim = tasks.eliminate?.filter(t => t.done).length || 0;
    const sched = tasks.schedule?.length || 0;

    const newAwards = [];

    const award = async (key) => {
      if (earnedKeys.includes(key)) return;
      newAwards.push(key);
      await supabase.from('user_badges').insert([{ user_id: user.id, badge_key: key }]);
    };

    if (doToday >= 5) await award('speed_runner');
    if (streak >= 7) await award('seven_day_streak');
    if (elim >= 5) await award('clean_desk');
    if (sched >= 10) await award('planner');

    if (newAwards.length > 0) {
      loadEarnedBadges();
    }
  };

  const earnedBadges = STATIC_BADGES.filter(b => earnedKeys.includes(b.key));

  return { earnedBadges, checkAndAwardBadges };
}
