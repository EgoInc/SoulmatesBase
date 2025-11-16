import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Shield,
  AlertTriangle,
  TrendingUp,
  DollarSign,
  CheckCircle2,
  XCircle,
  Activity,
  Eye,
  Info
} from "lucide-react";
import { motion } from "framer-motion";

// Inline risk scoring utilities
const getRiskLevelColor = (riskLevel) => {
  const colors = {
    low: 'bg-green-100 text-green-700 border-green-300',
    medium: 'bg-yellow-100 text-yellow-700 border-yellow-300',
    high: 'bg-orange-100 text-orange-700 border-orange-300',
    critical: 'bg-red-100 text-red-700 border-red-300'
  };
  return colors[riskLevel] || colors.low;
};

const getPatternIcon = (patternType) => {
  const icons = {
    spam_behavior: '📧',
    harassment_pattern: '⚠️',
    fraud_indicators: '💳',
    ban_evasion: '🚫',
    coordinated_activity: '👥',
    fake_profile: '🎭',
    payment_abuse: '💰',
    content_violation: '📝',
    impersonation: '👤',
    minor_risk: '🔞'
  };
  return icons[patternType] || '⚠️';
};

const formatRiskScore = (score) => {
  if (score >= 85) return { text: 'Критический', color: 'text-red-600', bgColor: 'bg-red-100' };
  if (score >= 60) return { text: 'Высокий', color: 'text-orange-600', bgColor: 'bg-orange-100' };
  if (score >= 30) return { text: 'Средний', color: 'text-yellow-600', bgColor: 'bg-yellow-100' };
  return { text: 'Низкий', color: 'text-green-600', bgColor: 'bg-green-100' };
};

const getRecommendedActions = (riskScore) => {
  const actions = [];

  if (riskScore.overall_score >= 85) {
    actions.push({
      action: 'immediate_review',
      priority: 'urgent',
      description: 'Требуется немедленная проверка Trust & Safety',
      auto_action: 'escalate_to_trust_safety'
    });
    
    if (riskScore.detected_patterns.includes('minor_risk')) {
      actions.push({
        action: 'suspend_account',
        priority: 'urgent',
        description: 'Немедленно заблокировать аккаунт (риск несовершеннолетнего)',
        auto_action: 'temp_suspend'
      });
    }
  }

  if (riskScore.overall_score >= 70) {
    actions.push({
      action: 'enhanced_monitoring',
      priority: 'high',
      description: 'Усиленный мониторинг активности',
      auto_action: 'flag_for_monitoring'
    });
  }

  if (riskScore.overall_score >= 50) {
    actions.push({
      action: 'manual_review',
      priority: 'medium',
      description: 'Требуется ручная проверка модератором',
      auto_action: 'assign_to_senior_mod'
    });
  }

  if (riskScore.detected_patterns.includes('fraud_indicators')) {
    actions.push({
      action: 'freeze_payments',
      priority: 'urgent',
      description: 'Заморозить платежные операции до проверки',
      auto_action: 'hold_payouts'
    });
  }

  if (riskScore.detected_patterns.includes('spam_behavior')) {
    actions.push({
      action: 'rate_limit',
      priority: 'medium',
      description: 'Ограничить частоту действий',
      auto_action: 'apply_rate_limits'
    });
  }

  return actions;
};

export default function RiskIndicator({ riskScore, compact = false }) {
  if (!riskScore) {
    return (
      <Badge variant="outline" className="bg-gray-50 text-gray-600">
        <Info className="w-3 h-3 mr-1" />
        Не оценено
      </Badge>
    );
  }

  const formatted = formatRiskScore(riskScore.overall_score);
  const recommendedActions = getRecommendedActions(riskScore);

  if (compact) {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Badge className={getRiskLevelColor(riskScore.risk_level)}>
              <Shield className="w-3 h-3 mr-1" />
              {riskScore.overall_score}
            </Badge>
          </TooltipTrigger>
          <TooltipContent>
            <div className="space-y-1">
              <p className="font-semibold">{formatted.text} риск</p>
              <p className="text-xs">Уверенность: {(riskScore.confidence_level * 100).toFixed(0)}%</p>
              {riskScore.detected_patterns.length > 0 && (
                <p className="text-xs">
                  Паттерны: {riskScore.detected_patterns.length}
                </p>
              )}
            </div>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  return (
    <Card className="border-none shadow-lg">
      <CardContent className="p-6">
        <div className="space-y-4">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={`p-3 rounded-full ${formatted.bgColor}`}>
                <Shield className={`w-6 h-6 ${formatted.color}`} />
              </div>
              <div>
                <h3 className="text-lg font-semibold">Risk Score</h3>
                <p className="text-sm text-gray-600">
                  Обновлено: {new Date(riskScore.last_updated).toLocaleString('ru-RU')}
                </p>
              </div>
            </div>
            <div className="text-right">
              <div className={`text-4xl font-bold ${formatted.color}`}>
                {riskScore.overall_score}
              </div>
              <Badge className={getRiskLevelColor(riskScore.risk_level)}>
                {formatted.text}
              </Badge>
            </div>
          </div>

          {/* Progress Bar */}
          <div>
            <Progress 
              value={riskScore.overall_score} 
              className="h-3"
            />
            <div className="flex justify-between text-xs text-gray-500 mt-1">
              <span>0 (Низкий)</span>
              <span>100 (Критический)</span>
            </div>
          </div>

          {/* Confidence & Method */}
          <div className="flex gap-3">
            <div className="flex-1 p-3 bg-blue-50 rounded-lg">
              <p className="text-xs text-blue-600 mb-1">Уверенность</p>
              <p className="text-lg font-bold text-blue-700">
                {(riskScore.confidence_level * 100).toFixed(0)}%
              </p>
            </div>
            <div className="flex-1 p-3 bg-purple-50 rounded-lg">
              <p className="text-xs text-purple-600 mb-1">Метод</p>
              <p className="text-sm font-medium text-purple-700 capitalize">
                {riskScore.calculation_method.replace('_', ' ')}
              </p>
            </div>
          </div>

          {/* Risk Breakdown */}
          {riskScore.risk_breakdown && (
            <div>
              <h4 className="text-sm font-semibold mb-2 flex items-center gap-2">
                <TrendingUp className="w-4 h-4" />
                Разбивка по категориям
              </h4>
              <div className="space-y-2">
                {Object.entries(riskScore.risk_breakdown).map(([key, value]) => (
                  value > 0 && (
                    <div key={key} className="flex items-center gap-2">
                      <span className="text-xs text-gray-600 capitalize flex-1">
                        {key.replace('_score', '').replace('_', ' ')}
                      </span>
                      <Progress value={value} max={30} className="flex-1 h-2" />
                      <span className="text-xs font-medium w-8 text-right">
                        {Math.round(value)}
                      </span>
                    </div>
                  )
                ))}
              </div>
            </div>
          )}

          {/* Detected Patterns */}
          {riskScore.detected_patterns && riskScore.detected_patterns.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <h4 className="text-sm font-semibold mb-2 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-orange-600" />
                Обнаруженные паттерны
              </h4>
              <div className="flex flex-wrap gap-2">
                {riskScore.detected_patterns.map((pattern, idx) => (
                  <Badge key={idx} variant="outline" className="bg-red-50 text-red-700 border-red-200">
                    <span className="mr-1">{getPatternIcon(pattern)}</span>
                    {pattern.replace('_', ' ')}
                  </Badge>
                ))}
              </div>
            </motion.div>
          )}

          {/* Recommended Actions */}
          {recommendedActions.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold mb-2 flex items-center gap-2">
                <Activity className="w-4 h-4 text-purple-600" />
                Рекомендуемые действия
              </h4>
              <div className="space-y-2">
                {recommendedActions.map((action, idx) => (
                  <div
                    key={idx}
                    className={`p-3 rounded-lg border-l-4 ${
                      action.priority === 'urgent' ? 'border-red-500 bg-red-50' :
                      action.priority === 'high' ? 'border-orange-500 bg-orange-50' :
                      'border-yellow-500 bg-yellow-50'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      {action.priority === 'urgent' && <AlertTriangle className="w-4 h-4 text-red-600" />}
                      <p className="text-sm font-medium capitalize">
                        {action.action.replace('_', ' ')}
                      </p>
                      <Badge variant="outline" className="text-xs">
                        {action.priority}
                      </Badge>
                    </div>
                    <p className="text-xs text-gray-700">{action.description}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Auto-Escalation Notice */}
          {riskScore.auto_escalated && (
            <div className="p-3 bg-purple-50 border border-purple-200 rounded-lg">
              <div className="flex items-center gap-2 text-purple-900">
                <Shield className="w-4 h-4" />
                <p className="text-sm font-medium">
                  Автоматически эскалировано к: {riskScore.escalated_to?.replace('_', ' ')}
                </p>
              </div>
            </div>
          )}

          {/* Review Status */}
          {riskScore.review_required && !riskScore.reviewed_by && (
            <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
              <div className="flex items-center gap-2 text-yellow-900">
                <Eye className="w-4 h-4" />
                <p className="text-sm font-medium">
                  Требуется ручная проверка модератором
                </p>
              </div>
            </div>
          )}

          {riskScore.reviewed_by && (
            <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
              <div className="flex items-center gap-2 text-green-900">
                <CheckCircle2 className="w-4 h-4" />
                <p className="text-sm">
                  Проверено модератором {new Date(riskScore.reviewed_at).toLocaleDateString('ru-RU')}
                </p>
              </div>
              {riskScore.manual_override && riskScore.override_reason && (
                <p className="text-xs text-green-700 mt-1">
                  Причина корректировки: {riskScore.override_reason}
                </p>
              )}
            </div>
          )}

          {/* Key Risk Factors */}
          {riskScore.risk_factors && (
            <div>
              <h4 className="text-sm font-semibold mb-2">Ключевые факторы риска</h4>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {riskScore.risk_factors.previous_violations > 0 && (
                  <div className="flex items-center gap-2 p-2 bg-red-50 rounded">
                    <XCircle className="w-3 h-3 text-red-600" />
                    <span>Нарушения: {riskScore.risk_factors.previous_violations}</span>
                  </div>
                )}
                {riskScore.risk_factors.reports_received > 0 && (
                  <div className="flex items-center gap-2 p-2 bg-orange-50 rounded">
                    <AlertTriangle className="w-3 h-3 text-orange-600" />
                    <span>Жалобы: {riskScore.risk_factors.reports_received}</span>
                  </div>
                )}
                {riskScore.risk_factors.payment_disputes > 0 && (
                  <div className="flex items-center gap-2 p-2 bg-yellow-50 rounded">
                    <DollarSign className="w-3 h-3 text-yellow-600" />
                    <span>Споры: {riskScore.risk_factors.payment_disputes}</span>
                  </div>
                )}
                {riskScore.risk_factors.failed_verifications > 0 && (
                  <div className="flex items-center gap-2 p-2 bg-purple-50 rounded">
                    <Shield className="w-3 h-3 text-purple-600" />
                    <span>KYC провалов: {riskScore.risk_factors.failed_verifications}</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}