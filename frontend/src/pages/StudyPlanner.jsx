import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import axios from "axios";
import { toast } from "sonner";
import { Calendar, Plus, Trash2, CheckCircle, Clock, Circle, Edit3, X } from "lucide-react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const ax = () => axios.create({ withCredentials: true });

const SUBJECTS = ["Mathematics", "Physics", "Chemistry", "Biology", "History", "English", "Computer Science", "Economics", "Geography", "Other"];
const STATUS_CONFIG = {
  not_started: { label: "Not Started", color: "#52525B", bg: "rgba(82,82,91,0.15)" },
  in_progress: { label: "In Progress", color: "#FFB000", bg: "rgba(255,176,0,0.15)" },
  completed: { label: "Completed", color: "#32D74B", bg: "rgba(50,215,75,0.15)" },
};

function getDaysInMonth(year, month) {
  return new Date(year, month + 1, 0).getDate();
}
function getFirstDayOfMonth(year, month) {
  return new Date(year, month, 1).getDay();
}

export default function StudyPlanner() {
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split("T")[0]);
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth());
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());
  const [tasks, setTasks] = useState([]);
  const [monthTasks, setMonthTasks] = useState([]);
  const [showAdd, setShowAdd] = useState(false);
  const [editTask, setEditTask] = useState(null);
  const [form, setForm] = useState({ title: "", subject: "Mathematics", status: "not_started", notes: "" });
  const [loading, setLoading] = useState(false);

  const monthKey = `${currentYear}-${String(currentMonth + 1).padStart(2, "0")}`;

  const loadTasks = useCallback(async () => {
    try {
      const [dayRes, monthRes] = await Promise.all([
        ax().get(`${API}/planner/tasks?date=${selectedDate}`),
        ax().get(`${API}/planner/tasks?month=${monthKey}`),
      ]);
      setTasks(dayRes.data);
      setMonthTasks(monthRes.data);
    } catch {}
  }, [selectedDate, monthKey]);

  useEffect(() => { loadTasks(); }, [loadTasks]);

  const getTaskDates = () => {
    const map = {};
    monthTasks.forEach(t => {
      if (!map[t.date]) map[t.date] = { total: 0, completed: 0 };
      map[t.date].total++;
      if (t.status === "completed") map[t.date].completed++;
    });
    return map;
  };

  const taskDates = getTaskDates();

  const handleSaveTask = async () => {
    if (!form.title.trim()) { toast.error("Title is required"); return; }
    setLoading(true);
    try {
      if (editTask) {
        await ax().put(`${API}/planner/tasks/${editTask._id}`, form);
        toast.success("Task updated");
      } else {
        await ax().post(`${API}/planner/tasks`, { ...form, date: selectedDate });
        toast.success("Task added!");
      }
      setShowAdd(false);
      setEditTask(null);
      setForm({ title: "", subject: "Mathematics", status: "not_started", notes: "" });
      loadTasks();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to save task");
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (task, newStatus) => {
    try {
      const res = await ax().put(`${API}/planner/tasks/${task._id}`, { status: newStatus });
      if (res.data.xp_gained > 0) toast.success(`+${res.data.xp_gained} XP earned!`);
      loadTasks();
    } catch {
      toast.error("Failed to update status");
    }
  };

  const handleDelete = async (taskId) => {
    try {
      await ax().delete(`${API}/planner/tasks/${taskId}`);
      toast.success("Task deleted");
      loadTasks();
    } catch {
      toast.error("Failed to delete task");
    }
  };

  const daysInMonth = getDaysInMonth(currentYear, currentMonth);
  const firstDay = getFirstDayOfMonth(currentYear, currentMonth);
  const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const today = new Date().toISOString().split("T")[0];

  const inputStyle = {
    background: "var(--bg-elevated)",
    border: "1px solid rgba(255,255,255,0.1)",
    color: "var(--text-primary)",
    borderRadius: "6px",
    padding: "8px 12px",
    width: "100%",
    fontSize: "14px",
    fontFamily: "'IBM Plex Sans', sans-serif",
    outline: "none",
  };

  return (
    <div className="min-h-screen px-4 sm:px-6 py-8 max-w-7xl mx-auto" data-testid="study-planner-page">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
        <p className="text-xs tracking-[0.2em] uppercase font-bold text-[#FFB000] mb-1">Study Planner</p>
        <h1 className="font-['Outfit'] font-black text-2xl sm:text-3xl text-white">Plan Your Journey</h1>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Calendar */}
        <div className="lg:col-span-2">
          <div
            className="p-4 rounded-md border"
            style={{ background: "var(--bg-surface)", borderColor: "rgba(255,255,255,0.08)" }}
            data-testid="calendar-widget"
          >
            {/* Month Nav */}
            <div className="flex items-center justify-between mb-4">
              <button
                onClick={() => { if (currentMonth === 0) { setCurrentMonth(11); setCurrentYear(y => y - 1); } else setCurrentMonth(m => m - 1); }}
                className="p-1.5 rounded hover:bg-white/5 text-[#A1A1AA] hover:text-white transition-colors"
                data-testid="calendar-prev-month"
              >
                &lt;
              </button>
              <span className="font-['Outfit'] font-bold text-sm text-white">{MONTH_NAMES[currentMonth]} {currentYear}</span>
              <button
                onClick={() => { if (currentMonth === 11) { setCurrentMonth(0); setCurrentYear(y => y + 1); } else setCurrentMonth(m => m + 1); }}
                className="p-1.5 rounded hover:bg-white/5 text-[#A1A1AA] hover:text-white transition-colors"
                data-testid="calendar-next-month"
              >
                &gt;
              </button>
            </div>

            {/* Day headers */}
            <div className="grid grid-cols-7 mb-2">
              {["S","M","T","W","T","F","S"].map((d, i) => (
                <div key={i} className="text-center text-xs text-[#52525B] py-1 font-bold">{d}</div>
              ))}
            </div>

            {/* Days */}
            <div className="grid grid-cols-7 gap-0.5">
              {Array.from({ length: firstDay }).map((_, i) => <div key={`empty-${i}`} />)}
              {Array.from({ length: daysInMonth }).map((_, i) => {
                const day = i + 1;
                const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
                const isSelected = dateStr === selectedDate;
                const isToday = dateStr === today;
                const dayTasks = taskDates[dateStr];
                const allDone = dayTasks && dayTasks.completed === dayTasks.total;

                return (
                  <button
                    key={day}
                    onClick={() => setSelectedDate(dateStr)}
                    className="relative aspect-square flex flex-col items-center justify-center rounded text-xs font-medium transition-colors"
                    style={{
                      background: isSelected ? "#FFB000" : isToday ? "rgba(255,176,0,0.1)" : "transparent",
                      color: isSelected ? "#000" : isToday ? "#FFB000" : "var(--text-secondary)",
                      border: isToday && !isSelected ? "1px solid rgba(255,176,0,0.4)" : "1px solid transparent",
                    }}
                    data-testid={`calendar-day-${dateStr}`}
                  >
                    {day}
                    {dayTasks && (
                      <div className="w-1 h-1 rounded-full mt-0.5" style={{ background: allDone ? "#32D74B" : "#FFB000" }} />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Legend */}
            <div className="flex gap-4 mt-4 pt-4 border-t text-xs" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
              {Object.entries(STATUS_CONFIG).map(([k, v]) => (
                <div key={k} className="flex items-center gap-1">
                  <div className="w-2 h-2 rounded-full" style={{ background: v.color }} />
                  <span className="text-[#52525B]">{v.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Task List */}
        <div className="lg:col-span-3">
          <div
            className="p-4 rounded-md border"
            style={{ background: "var(--bg-surface)", borderColor: "rgba(255,255,255,0.08)" }}
            data-testid="task-list-panel"
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-['Outfit'] font-semibold text-white">
                  {new Date(selectedDate + "T00:00:00").toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })}
                </h3>
                <p className="text-xs text-[#52525B]">{tasks.length} task{tasks.length !== 1 ? "s" : ""}</p>
              </div>
              <button
                onClick={() => { setShowAdd(true); setEditTask(null); setForm({ title: "", subject: "Mathematics", status: "not_started", notes: "" }); }}
                className="btn-amber flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-bold"
                data-testid="add-task-btn"
              >
                <Plus size={14} /> Add Task
              </button>
            </div>

            {/* Task Form */}
            {(showAdd || editTask) && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                className="mb-4 p-4 rounded-md border space-y-3"
                style={{ background: "var(--bg-elevated)", borderColor: "rgba(255,176,0,0.2)" }}
                data-testid="task-form"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-['Outfit'] font-bold text-white">{editTask ? "Edit Task" : "New Task"}</span>
                  <button onClick={() => { setShowAdd(false); setEditTask(null); }} className="text-[#52525B] hover:text-white"><X size={14} /></button>
                </div>
                <input
                  type="text"
                  placeholder="Task title"
                  value={form.title}
                  onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                  style={inputStyle}
                  data-testid="task-title-input"
                />
                <div className="grid grid-cols-2 gap-3">
                  <select value={form.subject} onChange={e => setForm(f => ({ ...f, subject: e.target.value }))} style={inputStyle} data-testid="task-subject-select">
                    {SUBJECTS.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                  <select value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))} style={inputStyle} data-testid="task-status-select">
                    {Object.entries(STATUS_CONFIG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                  </select>
                </div>
                <textarea
                  placeholder="Notes (optional)"
                  value={form.notes}
                  onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
                  rows={2}
                  style={{ ...inputStyle, resize: "vertical" }}
                  data-testid="task-notes-input"
                />
                <div className="flex gap-2">
                  <button
                    onClick={handleSaveTask}
                    disabled={loading}
                    className="btn-amber flex-1 py-2 rounded-md text-sm font-bold"
                    data-testid="task-save-btn"
                  >
                    {loading ? "Saving..." : editTask ? "Update" : "Add Task"}
                  </button>
                  <button
                    onClick={() => { setShowAdd(false); setEditTask(null); }}
                    className="px-4 py-2 rounded-md border text-sm"
                    style={{ borderColor: "rgba(255,255,255,0.1)", color: "#A1A1AA" }}
                    data-testid="task-cancel-btn"
                  >
                    Cancel
                  </button>
                </div>
              </motion.div>
            )}

            {/* Tasks */}
            {tasks.length === 0 ? (
              <div className="text-center py-12">
                <Calendar size={32} className="text-[#52525B] mx-auto mb-3" />
                <p className="text-sm text-[#52525B]">No tasks for this date</p>
                <p className="text-xs text-[#52525B] mt-1">Click "Add Task" to get started</p>
              </div>
            ) : (
              <div className="space-y-2" data-testid="tasks-list">
                {tasks.map(task => {
                  const sc = STATUS_CONFIG[task.status] || STATUS_CONFIG.not_started;
                  return (
                    <motion.div
                      key={task._id}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="group p-3 rounded-md border flex items-start gap-3"
                      style={{ background: "var(--bg-elevated)", borderColor: "rgba(255,255,255,0.06)" }}
                      data-testid={`task-item-${task._id}`}
                    >
                      <button
                        onClick={() => {
                          const nextStatus = task.status === "not_started" ? "in_progress" : task.status === "in_progress" ? "completed" : "not_started";
                          handleStatusChange(task, nextStatus);
                        }}
                        className="mt-0.5 shrink-0 transition-transform hover:scale-110"
                        data-testid={`task-status-toggle-${task._id}`}
                      >
                        {task.status === "completed" ? (
                          <CheckCircle size={18} style={{ color: "#32D74B" }} />
                        ) : task.status === "in_progress" ? (
                          <Clock size={18} style={{ color: "#FFB000" }} />
                        ) : (
                          <Circle size={18} style={{ color: "#52525B" }} />
                        )}
                      </button>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-white truncate" style={{ textDecoration: task.status === "completed" ? "line-through" : "none", opacity: task.status === "completed" ? 0.6 : 1 }}>
                          {task.title}
                        </p>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: sc.bg, color: sc.color }}>{sc.label}</span>
                          <span className="text-xs text-[#52525B]">{task.subject}</span>
                        </div>
                        {task.notes && <p className="text-xs text-[#52525B] mt-1 truncate">{task.notes}</p>}
                      </div>
                      <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => { setEditTask(task); setForm({ title: task.title, subject: task.subject, status: task.status, notes: task.notes || "" }); setShowAdd(false); }}
                          className="p-1.5 rounded hover:bg-white/10 text-[#52525B] hover:text-[#FFB000] transition-colors"
                          data-testid={`task-edit-btn-${task._id}`}
                        >
                          <Edit3 size={13} />
                        </button>
                        <button
                          onClick={() => handleDelete(task._id)}
                          className="p-1.5 rounded hover:bg-white/10 text-[#52525B] hover:text-[#FF3B30] transition-colors"
                          data-testid={`task-delete-btn-${task._id}`}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
