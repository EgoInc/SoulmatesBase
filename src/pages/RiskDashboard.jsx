import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Shield,
  AlertTriangle,
  TrendingUp,
  Users,
  Search,
  Filter,
  Eye,
  RefreshCw,
  Activity,
  Target,
  BarChart3
} from "lucide-react";
import { motion } from "framer-motion";
import RiskIndicator from "../components/RiskIndicator";

export default function RiskDashboard() {
  const queryClient = useQueryClient();
  const [currentUser, setCurrentUser] = useState(null);
  const [selectedEntity, setSelectedEntity] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [riskLevelFilter, setRiskLevelFilter] = useState("all");
  const [entityTypeFilter, setEntityTypeFilter] = useState("all");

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

  const { data: riskScores = [], isLoading: scoresLoading } = useQuery({
    queryKey: ['riskScores', riskLevelFilter, entityTypeFilter],
    queryFn: async () => {
      let scores = await base44.entities.RiskScore.list();

      if (riskLevelFilter !== "all") {
        scores = scores.filter(s => s.risk_level === riskLevelFilter);
      }
      if (entityTypeFilter !== "all") {
        scores = scores.filter(s => s.entity_type === entityTypeFilter);
      }

      return scores.sort((a, b) => b.overall_score - a.overall_score);
    },
    enabled: !!currentUser,
    refetchInterval: 30000
  });

  const { data: riskPatterns = [] } = useQuery({
    queryKey: ['riskPatterns'],
    queryFn: async () => {
      const patterns = await base44.entities.RiskPattern.list();
      return patterns.filter(p => p.status === "active").sort((a, b) => b.confidence - a.confidence);
    },
    enabled: !!currentUser
  });

  const filteredScores = riskScores.filter(score => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return score.entity_id?.toLowerCase().includes(query) ||
           score.entity_type?.toLowerCase().includes(query);
  });

  const stats = {
    total: riskScores.length,
    critical: riskScores.filter(s => s.risk_level === "critical").length,
    high: riskScores.filter(s => s.risk_level === "high").length,
    medium: riskScores.filter(s => s.risk_level === "medium").length,
    low: riskScores.filter(s => s.risk_level === "low").length,
    autoEscalated: riskScores.filter(s => s.auto_escalated).length,
    reviewRequired: riskScores.filter(s => s.review_required && !s.reviewed_by).length
  };

  const patternStats = {};
  riskPatterns.forEach(pattern => {
    patternStats[pattern.pattern_type] = (patternStats[pattern.pattern_type] || 0) + 1;
  });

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
            Risk Scoring Dashboard
          </h1>
          <p className="text-gray-600 mt-1">
            Автоматическая оценка рисков и обнаружение паттернов
          </p>
        </div>

        <Button
          onClick={() => queryClient.invalidateQueries(['riskScores', 'riskPatterns'])}
          variant="outline"
        >
          <RefreshCw className="w-4 h-4 mr-2" />
          Обновить
        </Button>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="border-none shadow-lg">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Всего оценок</p>
                <p className="text-3xl font-bold text-purple-600">{stats.total}</p>
              </div>
              <Shield className="w-12 h-12 text-purple-200" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-none shadow-lg">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Критические</p>
                <p className="text-3xl font-bold text-red-600">{stats.critical}</p>
              </div>
              <AlertTriangle className="w-12 h-12 text-red-200" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-none shadow-lg">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Эскалировано</p>
                <p className="text-3xl font-bold text-orange-600">{stats.autoEscalated}</p>
              </div>
              <TrendingUp className="w-12 h-12 text-orange-200" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-none shadow-lg">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Требуют проверки</p>
                <p className="text-3xl font-bold text-yellow-600">{stats.reviewRequired}</p>
              </div>
              <Eye className="w-12 h-12 text-yellow-200" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="scores" className="space-y-6">
        <TabsList className="grid w-full grid-cols-2 max-w-md">
          <TabsTrigger value="scores">
            <Target className="w-4 h-4 mr-2" />
            Risk Scores
          </TabsTrigger>
          <TabsTrigger value="patterns">
            <Activity className="w-4 h-4 mr-2" />
            Паттерны
          </TabsTrigger>
        </TabsList>

        {/* Risk Scores Tab */}
        <TabsContent value="scores" className="space-y-4">
          {/* Filters */}
          <div className="flex gap-4 flex-wrap">
            <div className="flex-1 min-w-64">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Поиск по ID..."
                  className="pl-10"
                />
              </div>
            </div>

            <Select value={riskLevelFilter} onValueChange={setRiskLevelFilter}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Уровень риска" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Все уровни</SelectItem>
                <SelectItem value="critical">Критический</SelectItem>
                <SelectItem value="high">Высокий</SelectItem>
                <SelectItem value="medium">Средний</SelectItem>
                <SelectItem value="low">Низкий</SelectItem>
              </SelectContent>
            </Select>

            <Select value={entityTypeFilter} onValueChange={setEntityTypeFilter}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Тип сущности" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Все типы</SelectItem>
                <SelectItem value="user">Пользователи</SelectItem>
                <SelectItem value="couple">Пары</SelectItem>
                <SelectItem value="coach">Коучи</SelectItem>
                <SelectItem value="content">Контент</SelectItem>
                <SelectItem value="payment">Платежи</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Scores List */}
          <div className="grid gap-4">
            {filteredScores.map((score) => (
              <motion.div
                key={score.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <Card
                  className="border-none shadow-lg hover:shadow-xl transition-shadow cursor-pointer"
                  onClick={() => setSelectedEntity(score)}
                >
                  <CardContent className="p-6">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <h3 className="font-semibold text-lg capitalize">
                            {score.entity_type}
                          </h3>
                          <Badge variant="outline" className="font-mono text-xs">
                            {score.entity_id?.slice(0, 12)}...
                          </Badge>
                          <Badge className={
                            score.risk_level === "critical" ? "bg-red-100 text-red-700" :
                            score.risk_level === "high" ? "bg-orange-100 text-orange-700" :
                            score.risk_level === "medium" ? "bg-yellow-100 text-yellow-700" :
                            "bg-green-100 text-green-700"
                          }>
                            {score.overall_score} / 100
                          </Badge>
                          {score.auto_escalated && (
                            <Badge className="bg-purple-100 text-purple-700">
                              <TrendingUp className="w-3 h-3 mr-1" />
                              Эскалировано
                            </Badge>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-2 mt-3">
                          {score.detected_patterns?.map((pattern, idx) => (
                            <Badge key={idx} variant="outline" className="bg-red-50 text-red-700 text-xs">
                              {pattern.replace('_', ' ')}
                            </Badge>
                          ))}
                        </div>

                        <div className="flex gap-4 mt-3 text-xs text-gray-500">
                          <span>Уверенность: {(score.confidence_level * 100).toFixed(0)}%</span>
                          <span>Метод: {score.calculation_method}</span>
                          <span>Обновлено: {new Date(score.last_updated).toLocaleString('ru-RU')}</span>
                        </div>
                      </div>

                      <Button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedEntity(score);
                        }}
                        size="sm"
                        variant="outline"
                      >
                        <Eye className="w-4 h-4 mr-2" />
                        Детали
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}

            {filteredScores.length === 0 && (
              <div className="text-center py-12">
                <Shield className="w-16 h-16 mx-auto mb-4 text-gray-300" />
                <p className="text-gray-600">Нет оценок, соответствующих фильтрам</p>
              </div>
            )}
          </div>
        </TabsContent>

        {/* Patterns Tab */}
        <TabsContent value="patterns" className="space-y-4">
          {/* Pattern Stats */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {Object.entries(patternStats).map(([pattern, count]) => (
              <Card key={pattern} className="border-none shadow">
                <CardContent className="p-4">
                  <p className="text-xs text-gray-600 capitalize mb-1">
                    {pattern.replace('_', ' ')}
                  </p>
                  <p className="text-2xl font-bold text-purple-600">{count}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Patterns List */}
          <div className="grid gap-4">
            {riskPatterns.map((pattern) => (
              <Card key={pattern.id} className="border-none shadow-lg">
                <CardContent className="p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="font-semibold capitalize">
                          {pattern.pattern_type.replace('_', ' ')}
                        </h3>
                        <Badge className={
                          pattern.severity === "critical" ? "bg-red-100 text-red-700" :
                          pattern.severity === "high" ? "bg-orange-100 text-orange-700" :
                          pattern.severity === "medium" ? "bg-yellow-100 text-yellow-700" :
                          "bg-blue-100 text-blue-700"
                        }>
                          {pattern.severity}
                        </Badge>
                        <Badge variant="outline">
                          Уверенность: {(pattern.confidence * 100).toFixed(0)}%
                        </Badge>
                      </div>

                      <p className="text-sm text-gray-600 mb-2">
                        {pattern.entity_type}: {pattern.entity_id?.slice(0, 16)}...
                      </p>

                      {pattern.indicators && pattern.indicators.length > 0 && (
                        <div className="flex flex-wrap gap-2 mt-2">
                          {pattern.indicators.map((ind, idx) => (
                            <Badge key={idx} variant="outline" className="text-xs">
                              {ind.indicator}: {ind.value}
                            </Badge>
                          ))}
                        </div>
                      )}

                      <div className="flex gap-4 mt-3 text-xs text-gray-500">
                        <span>Обнаружений: {pattern.occurrence_count}</span>
                        <span>Последнее: {new Date(pattern.last_detected).toLocaleString('ru-RU')}</span>
                        {pattern.action_taken && (
                          <span className="text-green-600">Действие: {pattern.action_taken}</span>
                        )}
                      </div>

                      {pattern.notes && (
                        <p className="text-sm text-gray-700 mt-2 p-2 bg-yellow-50 rounded">
                          📝 {pattern.notes}
                        </p>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}

            {riskPatterns.length === 0 && (
              <div className="text-center py-12">
                <Activity className="w-16 h-16 mx-auto mb-4 text-gray-300" />
                <p className="text-gray-600">Активных паттернов не обнаружено</p>
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>

      {/* Risk Detail Dialog */}
      <Dialog open={!!selectedEntity} onOpenChange={(open) => !open && setSelectedEntity(null)}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Детальная информация о риске</DialogTitle>
          </DialogHeader>

          {selectedEntity && <RiskIndicator riskScore={selectedEntity} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}