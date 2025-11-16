import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DollarSign,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Clock,
  User,
  CreditCard,
  FileText,
  TrendingUp,
  Calendar,
  Info
} from "lucide-react";
import { motion } from "framer-motion";

const DISPUTE_REASONS = [
  { value: "service_not_provided", label: "Услуга не оказана", severity: "high" },
  { value: "poor_quality", label: "Низкое качество услуги", severity: "medium" },
  { value: "unauthorized_charge", label: "Несанкционированное списание", severity: "high" },
  { value: "duplicate_charge", label: "Двойное списание", severity: "high" },
  { value: "cancelled_session", label: "Отмененная сессия", severity: "medium" },
  { value: "coach_no_show", label: "Коуч не появился", severity: "high" },
  { value: "technical_issues", label: "Технические проблемы", severity: "low" },
  { value: "other", label: "Другое", severity: "medium" }
];

const RESOLUTION_OPTIONS = [
  { value: "full_refund", label: "Полный возврат", icon: DollarSign, color: "bg-green-600" },
  { value: "partial_refund", label: "Частичный возврат", icon: TrendingUp, color: "bg-blue-600" },
  { value: "hold_payout", label: "Заморозить выплату коучу", icon: Clock, color: "bg-orange-600" },
  { value: "dismiss", label: "Отклонить спор", icon: XCircle, color: "bg-red-600" }
];

export default function PaymentDisputePanel({ 
  dispute, 
  order, 
  session, 
  couple, 
  coach,
  onResolve, 
  isPending 
}) {
  const [resolution, setResolution] = useState("");
  const [refundAmount, setRefundAmount] = useState("");
  const [resolutionNotes, setResolutionNotes] = useState("");
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);

  if (!dispute || !order) {
    return (
      <Alert>
        <Info className="w-4 h-4" />
        <AlertDescription>
          Данные спора недоступны
        </AlertDescription>
      </Alert>
    );
  }

  const disputeReason = DISPUTE_REASONS.find(r => r.value === dispute.reason);
  const maxRefund = order.amount || 0;

  const handleResolve = () => {
    const resolutionData = {
      resolution,
      notes: resolutionNotes,
      refund_amount: resolution === "full_refund" ? maxRefund : 
                     resolution === "partial_refund" ? parseFloat(refundAmount) : 0
    };

    onResolve(resolutionData);
    setShowConfirmDialog(false);
  };

  return (
    <div className="space-y-6">
      {/* Warning Alert */}
      <Alert className="bg-orange-50 border-orange-200">
        <AlertTriangle className="w-4 h-4 text-orange-600" />
        <AlertDescription className="text-orange-900">
          <strong>Финансовый спор:</strong> Решение влияет на выплату коучу и возврат средств паре.
        </AlertDescription>
      </Alert>

      {/* Dispute Overview */}
      <div className="grid grid-cols-3 gap-4">
        <Card className="border-none shadow-lg">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Сумма спора</p>
                <p className="text-2xl font-bold text-purple-600">
                  {order.amount} {order.currency || 'RUB'}
                </p>
              </div>
              <DollarSign className="w-10 h-10 text-purple-200" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-none shadow-lg">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Тип сессии</p>
                <p className="text-lg font-medium capitalize">
                  {order.type?.replace('_', ' ')}
                </p>
              </div>
              <FileText className="w-10 h-10 text-blue-200" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-none shadow-lg">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Статус платежа</p>
                <Badge className={
                  order.status === "paid" ? "bg-green-100 text-green-700" :
                  order.status === "refunded" ? "bg-red-100 text-red-700" :
                  "bg-yellow-100 text-yellow-700"
                }>
                  {order.status}
                </Badge>
              </div>
              <CreditCard className="w-10 h-10 text-green-200" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Dispute Details */}
      <Card className="border-none shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-orange-600" />
            Детали спора
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-xs text-gray-500">Причина спора</Label>
              <div className="flex items-center gap-2 mt-1">
                <p className="font-medium">{disputeReason?.label}</p>
                <Badge className={
                  disputeReason?.severity === "high" ? "bg-red-100 text-red-700" :
                  disputeReason?.severity === "medium" ? "bg-orange-100 text-orange-700" :
                  "bg-blue-100 text-blue-700"
                }>
                  {disputeReason?.severity}
                </Badge>
              </div>
            </div>
            <div>
              <Label className="text-xs text-gray-500">Дата создания</Label>
              <p className="mt-1">{new Date(dispute.created_date).toLocaleString('ru-RU')}</p>
            </div>
          </div>

          <div>
            <Label className="text-xs text-gray-500">Описание от пары</Label>
            <div className="mt-1 p-4 bg-gray-50 rounded-lg">
              <p className="text-sm text-gray-700">{dispute.description}</p>
            </div>
          </div>

          {dispute.evidence && dispute.evidence.length > 0 && (
            <div>
              <Label className="text-xs text-gray-500">Доказательства ({dispute.evidence.length})</Label>
              <div className="grid grid-cols-4 gap-2 mt-2">
                {dispute.evidence.map((url, idx) => (
                  <img
                    key={idx}
                    src={url}
                    alt={`Evidence ${idx + 1}`}
                    className="w-full aspect-square object-cover rounded-lg"
                  />
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Parties Involved */}
      <div className="grid grid-cols-2 gap-4">
        {/* Couple */}
        <Card className="border-none shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <User className="w-4 h-4" />
              Пара (истец)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-medium">{couple?.couple_name || 'Неизвестно'}</p>
            <p className="text-sm text-gray-600 mt-1">ID: {order.couple_id?.slice(0, 8)}</p>
          </CardContent>
        </Card>

        {/* Coach */}
        <Card className="border-none shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <User className="w-4 h-4" />
              Коуч (ответчик)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-medium">{coach?.display_name || 'Неизвестно'}</p>
            <p className="text-sm text-gray-600 mt-1">Рейтинг: {coach?.rating || 'N/A'} ⭐</p>
            {coach && (
              <p className="text-xs text-gray-500 mt-1">
                Доля коуча: {order.payout_share_coach || 0} {order.currency}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Session Info (if available) */}
      {session && (
        <Card className="border-none shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Calendar className="w-4 h-4" />
              Информация о сессии
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex justify-between">
              <span className="text-sm text-gray-600">Статус сессии:</span>
              <Badge>{session.status}</Badge>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-gray-600">Тип:</span>
              <span className="font-medium">{session.session_type}</span>
            </div>
            {session.scheduled_at && (
              <div className="flex justify-between">
                <span className="text-sm text-gray-600">Запланировано:</span>
                <span className="text-sm">{new Date(session.scheduled_at).toLocaleString('ru-RU')}</span>
              </div>
            )}
            {session.outcome && (
              <div className="flex justify-between">
                <span className="text-sm text-gray-600">Результат:</span>
                <Badge variant="outline">{session.outcome}</Badge>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Resolution Options */}
      <Card className="border-none shadow-lg">
        <CardHeader>
          <CardTitle>Решение по спору</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            {RESOLUTION_OPTIONS.map((option) => (
              <motion.button
                key={option.value}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setResolution(option.value)}
                className={`p-4 rounded-xl border-2 transition-all ${
                  resolution === option.value
                    ? "border-purple-500 bg-purple-50"
                    : "border-gray-200 hover:border-purple-300"
                }`}
              >
                <div className="flex flex-col items-center gap-2">
                  <div className={`p-3 rounded-lg ${option.color}`}>
                    <option.icon className="w-6 h-6 text-white" />
                  </div>
                  <p className="font-medium text-sm text-center">{option.label}</p>
                </div>
              </motion.button>
            ))}
          </div>

          {resolution === "partial_refund" && (
            <div>
              <Label>Сумма возврата (макс. {maxRefund} {order.currency})</Label>
              <Input
                type="number"
                value={refundAmount}
                onChange={(e) => setRefundAmount(Math.min(parseFloat(e.target.value) || 0, maxRefund))}
                max={maxRefund}
                placeholder="0"
                className="mt-1"
              />
            </div>
          )}

          <div>
            <Label>Заметки для обоснования решения *</Label>
            <Textarea
              value={resolutionNotes}
              onChange={(e) => setResolutionNotes(e.target.value)}
              placeholder="Подробно опишите причину вашего решения..."
              rows={4}
              className="mt-1"
            />
          </div>
        </CardContent>
      </Card>

      {/* Actions */}
      <Button
        onClick={() => setShowConfirmDialog(true)}
        disabled={isPending || !resolution || !resolutionNotes.trim()}
        className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700"
      >
        <CheckCircle2 className="w-4 h-4 mr-2" />
        Принять решение
      </Button>

      {/* Confirmation Dialog */}
      <Dialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Подтверждение решения</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <Alert className="bg-blue-50 border-blue-200">
              <Info className="w-4 h-4 text-blue-600" />
              <AlertDescription className="text-blue-900">
                Это решение повлияет на финансы обеих сторон и не может быть отменено без апелляции.
              </AlertDescription>
            </Alert>

            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-sm font-medium">Решение:</span>
                <span className="font-bold">
                  {RESOLUTION_OPTIONS.find(o => o.value === resolution)?.label}
                </span>
              </div>
              {(resolution === "full_refund" || resolution === "partial_refund") && (
                <div className="flex justify-between">
                  <span className="text-sm font-medium">Сумма возврата:</span>
                  <span className="font-bold text-green-600">
                    {resolution === "full_refund" ? maxRefund : refundAmount} {order.currency}
                  </span>
                </div>
              )}
              {resolution === "hold_payout" && (
                <div className="flex justify-between">
                  <span className="text-sm font-medium">Выплата коучу:</span>
                  <span className="font-bold text-orange-600">Заморожена</span>
                </div>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowConfirmDialog(false)}>
              Отмена
            </Button>
            <Button
              onClick={handleResolve}
              className="bg-purple-600 hover:bg-purple-700"
            >
              Подтвердить решение
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}