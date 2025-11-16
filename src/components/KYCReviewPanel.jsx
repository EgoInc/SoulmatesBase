import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Eye,
  ZoomIn,
  User,
  FileText,
  Calendar,
  MapPin,
  Shield,
  Info
} from "lucide-react";
import { motion } from "framer-motion";

const REJECTION_REASONS = [
  { value: "blurry_image", label: "Нечеткое изображение" },
  { value: "document_expired", label: "Документ просрочен" },
  { value: "mismatch_selfie", label: "Селфи не совпадает" },
  { value: "fake_document", label: "Поддельный документ" },
  { value: "incomplete_info", label: "Неполная информация" },
  { value: "underage", label: "Несовершеннолетний" },
  { value: "other", label: "Другая причина" }
];

const VERIFICATION_CHECKS = [
  { id: "document_legible", label: "Документ читабелен", critical: true },
  { id: "document_valid", label: "Документ действителен", critical: true },
  { id: "selfie_matches", label: "Селфи совпадает с документом", critical: true },
  { id: "document_authentic", label: "Документ подлинный", critical: true },
  { id: "age_verified", label: "Возраст подтвержден (18+)", critical: true },
  { id: "name_consistent", label: "Имя совпадает с профилем", critical: false },
  { id: "address_visible", label: "Адрес виден (если требуется)", critical: false }
];

export default function KYCReviewPanel({ verification, onApprove, onReject, onRequestInfo, isPending }) {
  const [selectedImage, setSelectedImage] = useState(null);
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [customReason, setCustomReason] = useState("");
  const [checks, setChecks] = useState(
    VERIFICATION_CHECKS.reduce((acc, check) => ({
      ...acc,
      [check.id]: null // null = not checked, true = pass, false = fail
    }), {})
  );

  if (!verification) {
    return (
      <Alert>
        <Info className="w-4 h-4" />
        <AlertDescription>
          Данные верификации недоступны
        </AlertDescription>
      </Alert>
    );
  }

  const allCriticalChecksPassed = VERIFICATION_CHECKS
    .filter(c => c.critical)
    .every(c => checks[c.id] === true);

  const anyCriticalCheckFailed = VERIFICATION_CHECKS
    .filter(c => c.critical)
    .some(c => checks[c.id] === false);

  const toggleCheck = (checkId) => {
    setChecks(prev => ({
      ...prev,
      [checkId]: prev[checkId] === null ? true : prev[checkId] === true ? false : null
    }));
  };

  const getCheckIcon = (value) => {
    if (value === true) return <CheckCircle2 className="w-5 h-5 text-green-600" />;
    if (value === false) return <XCircle className="w-5 h-5 text-red-600" />;
    return <div className="w-5 h-5 border-2 border-gray-300 rounded" />;
  };

  const handleReject = () => {
    const reason = rejectionReason === "other" ? customReason : 
      REJECTION_REASONS.find(r => r.value === rejectionReason)?.label || rejectionReason;
    
    onReject(reason, checks);
    setShowRejectDialog(false);
  };

  const handleApprove = () => {
    if (!allCriticalChecksPassed) {
      alert("Все критические проверки должны быть пройдены для одобрения");
      return;
    }
    onApprove(checks);
  };

  return (
    <div className="space-y-6">
      {/* Warning Alert */}
      <Alert className="bg-purple-50 border-purple-200">
        <Shield className="w-4 h-4 text-purple-600" />
        <AlertDescription className="text-purple-900">
          <strong>Конфиденциально:</strong> Персональные данные защищены. Используйте только для верификации.
        </AlertDescription>
      </Alert>

      {/* Verification Info */}
      <Card className="border-none shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="w-5 h-5" />
            Информация о верификации
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-xs text-gray-500">Тип документа</Label>
              <p className="font-medium capitalize">{verification.id_doc_type?.replace('_', ' ')}</p>
            </div>
            <div>
              <Label className="text-xs text-gray-500">Дата отправки</Label>
              <p className="text-sm">
                {new Date(verification.submitted_at || verification.created_date).toLocaleString('ru-RU')}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Documents Review */}
      <div className="grid grid-cols-2 gap-4">
        {/* ID Document */}
        <Card className="border-none shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FileText className="w-4 h-4" />
              Документ
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="relative group">
              <img
                src={verification.id_doc_url}
                alt="ID Document"
                className="w-full aspect-video object-cover rounded-lg cursor-pointer"
                onClick={() => setSelectedImage(verification.id_doc_url)}
              />
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-all rounded-lg flex items-center justify-center">
                <ZoomIn className="w-8 h-8 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Selfie */}
        <Card className="border-none shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <User className="w-4 h-4" />
              Селфи с документом
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="relative group">
              <img
                src={verification.selfie_url}
                alt="Selfie"
                className="w-full aspect-video object-cover rounded-lg cursor-pointer"
                onClick={() => setSelectedImage(verification.selfie_url)}
              />
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-all rounded-lg flex items-center justify-center">
                <ZoomIn className="w-8 h-8 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Verification Checklist */}
      <Card className="border-none shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5" />
            Чек-лист верификации
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {VERIFICATION_CHECKS.map((check) => (
            <motion.div
              key={check.id}
              whileHover={{ scale: 1.02 }}
              className={`flex items-center gap-3 p-3 rounded-lg border-2 cursor-pointer transition-all ${
                checks[check.id] === true ? "border-green-300 bg-green-50" :
                checks[check.id] === false ? "border-red-300 bg-red-50" :
                "border-gray-200 bg-white hover:border-purple-300"
              }`}
              onClick={() => toggleCheck(check.id)}
            >
              {getCheckIcon(checks[check.id])}
              <div className="flex-1">
                <p className="font-medium text-sm">{check.label}</p>
                {check.critical && (
                  <Badge variant="outline" className="text-xs bg-red-50 text-red-700 border-red-200 mt-1">
                    Критично
                  </Badge>
                )}
              </div>
            </motion.div>
          ))}
        </CardContent>
      </Card>

      {/* Actions */}
      <div className="flex gap-3">
        <Button
          onClick={() => setShowRejectDialog(true)}
          disabled={isPending || !anyCriticalCheckFailed}
          variant="outline"
          className="flex-1 border-red-300 text-red-600 hover:bg-red-50"
        >
          <XCircle className="w-4 h-4 mr-2" />
          Отклонить
        </Button>
        <Button
          onClick={() => onRequestInfo("Пожалуйста, загрузите более четкие фотографии документа")}
          disabled={isPending}
          variant="outline"
          className="flex-1"
        >
          <AlertTriangle className="w-4 h-4 mr-2" />
          Запросить инфо
        </Button>
        <Button
          onClick={handleApprove}
          disabled={isPending || !allCriticalChecksPassed}
          className="flex-1 bg-green-600 hover:bg-green-700"
        >
          <CheckCircle2 className="w-4 h-4 mr-2" />
          Одобрить
        </Button>
      </div>

      {/* Image Zoom Dialog */}
      <Dialog open={!!selectedImage} onOpenChange={() => setSelectedImage(null)}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Увеличенное изображение</DialogTitle>
          </DialogHeader>
          <img
            src={selectedImage}
            alt="Enlarged"
            className="w-full max-h-[70vh] object-contain rounded-lg"
          />
        </DialogContent>
      </Dialog>

      {/* Rejection Dialog */}
      <Dialog open={showRejectDialog} onOpenChange={setShowRejectDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Отклонить верификацию</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <Label>Причина отклонения *</Label>
              <Select value={rejectionReason} onValueChange={setRejectionReason}>
                <SelectTrigger>
                  <SelectValue placeholder="Выберите причину" />
                </SelectTrigger>
                <SelectContent>
                  {REJECTION_REASONS.map((reason) => (
                    <SelectItem key={reason.value} value={reason.value}>
                      {reason.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {rejectionReason === "other" && (
              <div>
                <Label>Опишите причину</Label>
                <Textarea
                  value={customReason}
                  onChange={(e) => setCustomReason(e.target.value)}
                  placeholder="Подробно опишите причину отклонения..."
                  rows={3}
                />
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowRejectDialog(false)}>
              Отмена
            </Button>
            <Button
              onClick={handleReject}
              disabled={!rejectionReason || (rejectionReason === "other" && !customReason.trim())}
              className="bg-red-600 hover:bg-red-700"
            >
              Отклонить верификацию
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}