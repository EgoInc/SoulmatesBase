import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Shield,
  Search,
  Download,
  Filter,
  RefreshCw,
  Calendar,
  User,
  Activity,
  AlertTriangle,
  TrendingUp,
  Clock,
  FileText
} from "lucide-react";
import AuditLogViewer from "../components/AuditLogViewer";
import { motion } from "framer-motion";

export default function AuditDashboard() {
  const queryClient = useQueryClient();
  const [currentUser, setCurrentUser] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [eventTypeFilter, setEventTypeFilter] = useState("all");
  const [severityFilter, setSeverityFilter] = useState("all");
  const [actorFilter, setActorFilter] = useState("all");
  const [dateRange, setDateRange] = useState("today");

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

  const { data: auditLogs = [], isLoading } = useQuery({
    queryKey: ['auditLogs', eventTypeFilter, severityFilter, actorFilter, dateRange],
    queryFn: async () => {
      let logs = await base44.entities.AuditLog.list('-created_date', 100);

      // Filter by event type
      if (eventTypeFilter !== "all") {
        logs = logs.filter(log => log.event_type === eventTypeFilter);
      }

      // Filter by severity
      if (severityFilter !== "all") {
        logs = logs.filter(log => log.severity === severityFilter);
      }

      // Filter by actor type
      if (actorFilter !== "all") {
        logs = logs.filter(log => log.actor_type === actorFilter);
      }

      // Filter by date range
      const now = new Date();
      if (dateRange === "today") {
        const startOfDay = new Date(now.setHours(0, 0, 0, 0));
        logs = logs.filter(log => new Date(log.created_date) >= startOfDay);
      } else if (dateRange === "week") {
        const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        logs = logs.filter(log => new Date(log.created_date) >= weekAgo);
      } else if (dateRange === "month") {
        const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        logs = logs.filter(log => new Date(log.created_date) >= monthAgo);
      }

      return logs;
    },
    enabled: !!currentUser,
    refetchInterval: 10000
  });

  const filteredLogs = auditLogs.filter(log => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      log.description?.toLowerCase().includes(query) ||
      log.actor_email?.toLowerCase().includes(query) ||
      log.actor_id?.toLowerCase().includes(query) ||
      log.target_entity_id?.toLowerCase().includes(query) ||
      log.action?.toLowerCase().includes(query)
    );
  });

  const stats = {
    total: auditLogs.length,
    critical: auditLogs.filter(l => l.severity === "critical").length,
    warning: auditLogs.filter(l => l.severity === "warning").length,
    failed: auditLogs.filter(l => !l.success).length,
    moderators: new Set(auditLogs.filter(l => l.actor_type === "moderator").map(l => l.actor_id)).size,
    avgDuration: auditLogs.reduce((sum, l) => sum + (l.duration_ms || 0), 0) / auditLogs.length || 0
  };

  const eventTypeStats = {};
  auditLogs.forEach(log => {
    eventTypeStats[log.event_type] = (eventTypeStats[log.event_type] || 0) + 1;
  });

  const topEventTypes = Object.entries(eventTypeStats)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  const handleExport = () => {
    const csv = [
      ['Timestamp', 'Event', 'Action', 'Actor', 'Target', 'Severity', 'Success'].join(','),
      ...filteredLogs.map(log => [
        log.created_date,
        log.event_type,
        log.action,
        log.actor_email || log.actor_id,
        log.target_entity_id || '',
        log.severity,
        log.success ? 'Yes' : 'No'
      ].join(','))
    ].join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `audit-log-${new Date().toISOString()}.csv`;
    a.click();
  };

  if (!currentUser) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-pulse text-purple-600">
          <Shield className="w-16 h-16 animate-bounce" />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <Shield className="w-8 h-8 text-purple-600" />
            Audit Log
          </h1>
          <p className="text-gray-600 mt-1">
            Полная история действий в системе
          </p>
        </div>

        <div className="flex gap-2">
          <Button
            onClick={() => queryClient.invalidateQueries(['auditLogs'])}
            variant="outline"
          >
            <RefreshCw className="w-4 h-4 mr-2" />
            Обновить
          </Button>
          <Button
            onClick={handleExport}
            variant="outline"
          >
            <Download className="w-4 h-4 mr-2" />
            Экспорт
          </Button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
        <Card className="border-none shadow-lg">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-600">Всего</p>
                <p className="text-2xl font-bold text-purple-600">{stats.total}</p>
              </div>
              <FileText className="w-8 h-8 text-purple-200" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-none shadow-lg">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-600">Критические</p>
                <p className="text-2xl font-bold text-red-600">{stats.critical}</p>
              </div>
              <AlertTriangle className="w-8 h-8 text-red-200" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-none shadow-lg">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-600">Предупреждения</p>
                <p className="text-2xl font-bold text-yellow-600">{stats.warning}</p>
              </div>
              <AlertTriangle className="w-8 h-8 text-yellow-200" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-none shadow-lg">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-600">Ошибки</p>
                <p className="text-2xl font-bold text-orange-600">{stats.failed}</p>
              </div>
              <AlertTriangle className="w-8 h-8 text-orange-200" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-none shadow-lg">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-600">Модераторов</p>
                <p className="text-2xl font-bold text-blue-600">{stats.moderators}</p>
              </div>
              <User className="w-8 h-8 text-blue-200" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-none shadow-lg">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-600">Avg Time</p>
                <p className="text-2xl font-bold text-green-600">
                  {Math.round(stats.avgDuration)}ms
                </p>
              </div>
              <Clock className="w-8 h-8 text-green-200" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Top Event Types */}
      <Card className="border-none shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-purple-600" />
            Топ событий
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-5 gap-3">
            {topEventTypes.map(([type, count]) => (
              <div key={type} className="p-3 bg-purple-50 rounded-lg">
                <p className="text-xs text-gray-600 capitalize mb-1">
                  {type.replace('_', ' ')}
                </p>
                <p className="text-2xl font-bold text-purple-600">{count}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Filters */}
      <Card className="border-none shadow-lg">
        <CardContent className="p-4">
          <div className="flex gap-3 flex-wrap">
            <div className="flex-1 min-w-64">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Поиск по описанию, актору, ID..."
                  className="pl-10"
                />
              </div>
            </div>

            <Select value={dateRange} onValueChange={setDateRange}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Все время</SelectItem>
                <SelectItem value="today">Сегодня</SelectItem>
                <SelectItem value="week">Неделя</SelectItem>
                <SelectItem value="month">Месяц</SelectItem>
              </SelectContent>
            </Select>

            <Select value={eventTypeFilter} onValueChange={setEventTypeFilter}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Тип события" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Все типы</SelectItem>
                <SelectItem value="moderation_action">Модерация</SelectItem>
                <SelectItem value="data_change">Изменение данных</SelectItem>
                <SelectItem value="user_login">Вход</SelectItem>
                <SelectItem value="user_logout">Выход</SelectItem>
                <SelectItem value="security_event">Безопасность</SelectItem>
                <SelectItem value="entity_created">Создано</SelectItem>
                <SelectItem value="entity_updated">Обновлено</SelectItem>
                <SelectItem value="entity_deleted">Удалено</SelectItem>
              </SelectContent>
            </Select>

            <Select value={severityFilter} onValueChange={setSeverityFilter}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="Важность" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Все</SelectItem>
                <SelectItem value="info">Info</SelectItem>
                <SelectItem value="warning">Warning</SelectItem>
                <SelectItem value="critical">Critical</SelectItem>
              </SelectContent>
            </Select>

            <Select value={actorFilter} onValueChange={setActorFilter}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="Актор" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Все</SelectItem>
                <SelectItem value="user">User</SelectItem>
                <SelectItem value="moderator">Moderator</SelectItem>
                <SelectItem value="admin">Admin</SelectItem>
                <SelectItem value="system">System</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Audit Logs */}
      <AuditLogViewer logs={filteredLogs} />
    </div>
  );
}