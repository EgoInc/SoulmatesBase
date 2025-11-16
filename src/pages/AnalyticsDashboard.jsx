import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  AreaChart,
  Area
} from "recharts";
import {
  Shield,
  TrendingUp,
  TrendingDown,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Users,
  Activity,
  Target,
  Award,
  Zap,
  Download
} from "lucide-react";
import { motion } from "framer-motion";

const COLORS = {
  primary: '#8b5cf6',
  success: '#10b981',
  warning: '#f59e0b',
  danger: '#ef4444',
  info: '#3b82f6'
};

const PIE_COLORS = ['#8b5cf6', '#ec4899', '#f59e0b', '#10b981', '#3b82f6'];

export default function AnalyticsDashboard() {
  const [currentUser, setCurrentUser] = useState(null);
  const [timeRange, setTimeRange] = useState('week');

  useEffect(() => {
    checkAccess();
  }, []);

  const checkAccess = async () => {
    try {
      const user = await base44.auth.me();
      setCurrentUser(user);

      if (user.role !== "admin" && user.role !== "moderator") {
        alert("У вас нет доступа к этой странице");
        window.location.href = "/";
        return;
      }
    } catch (error) {
      console.error("Error checking access:", error);
      window.location.href = "/";
    }
  };

  const { data: moderationCases = [] } = useQuery({
    queryKey: ['moderationCases'],
    queryFn: () => base44.entities.ModerationCase.list(),
    enabled: !!currentUser
  });

  const { data: moderationActions = [] } = useQuery({
    queryKey: ['moderationActions'],
    queryFn: () => base44.entities.ModerationAction.list(),
    enabled: !!currentUser
  });

  const { data: moderators = [] } = useQuery({
    queryKey: ['moderatorProfiles'],
    queryFn: () => base44.entities.ModeratorProfile.list(),
    enabled: !!currentUser
  });

  const { data: appeals = [] } = useQuery({
    queryKey: ['appeals'],
    queryFn: () => base44.entities.Appeal.list(),
    enabled: !!currentUser
  });

  const { data: riskScores = [] } = useQuery({
    queryKey: ['riskScores'],
    queryFn: () => base44.entities.RiskScore.list(),
    enabled: !!currentUser
  });

  const filterByTimeRange = (items, dateField = 'created_date') => {
    const now = new Date();
    let cutoff;

    switch (timeRange) {
      case 'today':
        cutoff = new Date(now.setHours(0, 0, 0, 0));
        break;
      case 'week':
        cutoff = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case 'month':
        cutoff = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        break;
      default:
        return items;
    }

    return items.filter(item => new Date(item[dateField]) >= cutoff);
  };

  const filteredCases = filterByTimeRange(moderationCases);
  const filteredActions = filterByTimeRange(moderationActions);
  const filteredAppeals = filterByTimeRange(appeals);

  // Calculate KPIs
  const stats = {
    totalCases: filteredCases.length,
    resolvedCases: filteredCases.filter(c => c.status === 'resolved').length,
    pendingCases: filteredCases.filter(c => c.status === 'pending').length,
    urgentCases: filteredCases.filter(c => c.priority === 'urgent').length,
    activeModerators: moderators.filter(m => ['online', 'on_shift'].includes(m.status)).length,
    totalActions: filteredActions.length,
    appealRate: filteredCases.length > 0 ? (filteredAppeals.length / filteredCases.length * 100).toFixed(1) : 0,
    avgResolutionTime: calculateAvgResolutionTime(filteredCases),
    criticalRisks: riskScores.filter(r => r.risk_level === 'critical').length
  };

  function calculateAvgResolutionTime(cases) {
    const resolved = cases.filter(c => c.resolved_at);
    if (resolved.length === 0) return 0;
    
    const totalMinutes = resolved.reduce((sum, c) => {
      const created = new Date(c.created_date);
      const resolved = new Date(c.resolved_at);
      return sum + (resolved - created) / 1000 / 60;
    }, 0);
    
    return Math.round(totalMinutes / resolved.length);
  }

  // Case Status Distribution
  const statusData = [
    { name: 'Pending', value: filteredCases.filter(c => c.status === 'pending').length },
    { name: 'In Progress', value: filteredCases.filter(c => c.status === 'in_progress').length },
    { name: 'Resolved', value: filteredCases.filter(c => c.status === 'resolved').length },
    { name: 'Appealed', value: filteredCases.filter(c => c.status === 'appealed').length },
    { name: 'Escalated', value: filteredCases.filter(c => c.status === 'escalated').length }
  ].filter(d => d.value > 0);

  // Cases by Type
  const typeData = {};
  filteredCases.forEach(c => {
    typeData[c.type] = (typeData[c.type] || 0) + 1;
  });
  const caseTypeData = Object.entries(typeData).map(([name, value]) => ({
    name: name.replace('_', ' '),
    value
  }));

  // Actions over time (last 7 days)
  const actionTimeline = [];
  for (let i = 6; i >= 0; i--) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    const dateStr = date.toISOString().split('T')[0];
    
    const dayActions = filteredActions.filter(a => {
      const actionDate = new Date(a.created_date).toISOString().split('T')[0];
      return actionDate === dateStr;
    });
    
    actionTimeline.push({
      date: date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }),
      actions: dayActions.length,
      approvals: dayActions.filter(a => a.action_type === 'approve').length,
      rejections: dayActions.filter(a => a.action_type === 'reject').length
    });
  }

  // Moderator Performance
  const modPerformance = moderators.map(mod => {
    const modActions = filteredActions.filter(a => a.moderator_id === mod.user_id);
    return {
      name: mod.user_id?.slice(0, 8) || 'Unknown',
      actions: modActions.length,
      avgTime: mod.kpi_stats?.avg_resolution_time_minutes || 0
    };
  }).sort((a, b) => b.actions - a.actions).slice(0, 5);

  // Priority Distribution
  const priorityData = [
    { name: 'Low', value: filteredCases.filter(c => c.priority === 'low').length, color: COLORS.info },
    { name: 'Medium', value: filteredCases.filter(c => c.priority === 'medium').length, color: COLORS.warning },
    { name: 'High', value: filteredCases.filter(c => c.priority === 'high').length, color: COLORS.danger },
    { name: 'Urgent', value: filteredCases.filter(c => c.priority === 'urgent').length, color: COLORS.danger }
  ].filter(d => d.value > 0);

  // Risk Score Distribution
  const riskDistribution = [
    { name: 'Low', value: riskScores.filter(r => r.risk_level === 'low').length },
    { name: 'Medium', value: riskScores.filter(r => r.risk_level === 'medium').length },
    { name: 'High', value: riskScores.filter(r => r.risk_level === 'high').length },
    { name: 'Critical', value: riskScores.filter(r => r.risk_level === 'critical').length }
  ];

  if (!currentUser) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-pulse text-purple-600">
          <Shield className="w-16 h-16 animate-bounce" />
        </div>
      </div>
    );
  }

  const resolutionRate = stats.totalCases > 0 
    ? ((stats.resolvedCases / stats.totalCases) * 100).toFixed(1)
    : 0;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <Activity className="w-8 h-8 text-purple-600" />
            Analytics Dashboard
          </h1>
          <p className="text-gray-600 mt-1">
            Аналитика модерации и KPI
          </p>
        </div>

        <div className="flex gap-2">
          <Select value={timeRange} onValueChange={setTimeRange}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="today">Сегодня</SelectItem>
              <SelectItem value="week">Неделя</SelectItem>
              <SelectItem value="month">Месяц</SelectItem>
              <SelectItem value="all">Все время</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline">
            <Download className="w-4 h-4 mr-2" />
            Экспорт
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          <Card className="border-none shadow-lg">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Всего кейсов</p>
                  <p className="text-3xl font-bold text-purple-600">{stats.totalCases}</p>
                  <div className="flex items-center gap-1 mt-1">
                    <TrendingUp className="w-3 h-3 text-green-600" />
                    <span className="text-xs text-green-600">+12%</span>
                  </div>
                </div>
                <Shield className="w-12 h-12 text-purple-200" />
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
          <Card className="border-none shadow-lg">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Решено</p>
                  <p className="text-3xl font-bold text-green-600">{stats.resolvedCases}</p>
                  <div className="flex items-center gap-1 mt-1">
                    <span className="text-xs text-gray-600">{resolutionRate}% rate</span>
                  </div>
                </div>
                <CheckCircle2 className="w-12 h-12 text-green-200" />
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
          <Card className="border-none shadow-lg">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Срочные</p>
                  <p className="text-3xl font-bold text-red-600">{stats.urgentCases}</p>
                  <div className="flex items-center gap-1 mt-1">
                    <AlertTriangle className="w-3 h-3 text-red-600" />
                    <span className="text-xs text-red-600">Требуют внимания</span>
                  </div>
                </div>
                <AlertTriangle className="w-12 h-12 text-red-200" />
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
          <Card className="border-none shadow-lg">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Avg Time</p>
                  <p className="text-3xl font-bold text-blue-600">{stats.avgResolutionTime}m</p>
                  <div className="flex items-center gap-1 mt-1">
                    <Clock className="w-3 h-3 text-blue-600" />
                    <span className="text-xs text-blue-600">Resolution time</span>
                  </div>
                </div>
                <Clock className="w-12 h-12 text-blue-200" />
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Actions Timeline */}
        <Card className="border-none shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-purple-600" />
              Динамика действий
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <AreaChart data={actionTimeline}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" style={{ fontSize: '12px' }} />
                <YAxis style={{ fontSize: '12px' }} />
                <Tooltip />
                <Legend />
                <Area type="monotone" dataKey="actions" stackId="1" stroke={COLORS.primary} fill={COLORS.primary} name="Всего" />
                <Area type="monotone" dataKey="approvals" stackId="1" stroke={COLORS.success} fill={COLORS.success} name="Одобрено" />
                <Area type="monotone" dataKey="rejections" stackId="1" stroke={COLORS.danger} fill={COLORS.danger} name="Отклонено" />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Case Status Distribution */}
        <Card className="border-none shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Target className="w-5 h-5 text-purple-600" />
              Статусы кейсов
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie
                  data={statusData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {statusData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Moderator Performance */}
        <Card className="border-none shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Award className="w-5 h-5 text-purple-600" />
              Топ модераторов
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={modPerformance}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" style={{ fontSize: '12px' }} />
                <YAxis style={{ fontSize: '12px' }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="actions" fill={COLORS.primary} name="Действий" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Risk Distribution */}
        <Card className="border-none shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-purple-600" />
              Распределение рисков
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={riskDistribution} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" style={{ fontSize: '12px' }} />
                <YAxis dataKey="name" type="category" style={{ fontSize: '12px' }} />
                <Tooltip />
                <Bar dataKey="value" fill={COLORS.danger} name="Количество" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Additional Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="border-none shadow-lg">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold">Активность</h3>
              <Zap className="w-5 h-5 text-yellow-500" />
            </div>
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Модераторов онлайн:</span>
                <span className="font-bold">{stats.activeModerators}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Всего действий:</span>
                <span className="font-bold">{stats.totalActions}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Апелляций:</span>
                <span className="font-bold">{filteredAppeals.length}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-none shadow-lg">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold">Эффективность</h3>
              <Target className="w-5 h-5 text-green-500" />
            </div>
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Resolution Rate:</span>
                <span className="font-bold text-green-600">{resolutionRate}%</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Appeal Rate:</span>
                <span className="font-bold text-orange-600">{stats.appealRate}%</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Avg Resolution:</span>
                <span className="font-bold text-blue-600">{stats.avgResolutionTime}m</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-none shadow-lg">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold">Безопасность</h3>
              <Shield className="w-5 h-5 text-red-500" />
            </div>
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Критические риски:</span>
                <span className="font-bold text-red-600">{stats.criticalRisks}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Всего оценок:</span>
                <span className="font-bold">{riskScores.length}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Auto-escalated:</span>
                <span className="font-bold text-purple-600">
                  {riskScores.filter(r => r.auto_escalated).length}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}