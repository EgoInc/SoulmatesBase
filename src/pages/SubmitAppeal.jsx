import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Alert,
  AlertDescription,
} from "@/components/ui/alert";
import {
  Shield,
  Upload,
  X,
  CheckCircle2,
  Clock,
  AlertTriangle,
  FileText,
  Info
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const APPEAL_TYPES = [
  { value: "content_removal", label: "Удаление контента", description: "Ваш контент был удален" },
  { value: "account_suspension", label: "Блокировка аккаунта", description: "Ваш аккаунт заблокирован" },
  { value: "coach_rejection", label: "Отклонение заявки коуча", description: "Ваша заявка на коуча отклонена" },
  { value: "payment_hold", label: "Удержание платежа", description: "Ваш платеж заморожен" },
  { value: "kyc_rejection", label: "Отклонение верификации", description: "Верификация не пройдена" },
  { value: "other", label: "Другое", description: "Другая причина апелляции" }
];

export default function SubmitAppeal() {
  const queryClient = useQueryClient();
  const [currentUser, setCurrentUser] = useState(null);
  const [selectedCase, setSelectedCase] = useState(null);
  
  const [formData, setFormData] = useState({
    appeal_type: "",
    reason: "",
    additional_evidence: []
  });
  
  const [uploadingEvidence, setUploadingEvidence] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);

  useEffect(() => {
    loadUser();
  }, []);

  const loadUser = async () => {
    try {
      const user = await base44.auth.me();
      setCurrentUser(user);
    } catch (error) {
      console.error("Error loading user:", error);
    }
  };

  // Fetch user's moderation cases (where they were affected)
  const { data: myCases = [], isLoading: casesLoading } = useQuery({
    queryKey: ['myCases', currentUser?.id],
    queryFn: async () => {
      const cases = await base44.entities.ModerationCase.list();
      
      // Filter cases that affect this user
      const userCases = cases.filter(c => {
        // Check if user is involved in the case
        return c.object_id?.includes(currentUser.id) || 
               c.user_id === currentUser.id ||
               c.status === "resolved"; // Can appeal resolved cases
      });

      // Enrich with actions to see what was done
      const enriched = await Promise.all(
        userCases.map(async (c) => {
          const actions = await base44.entities.ModerationAction.filter({ case_id: c.id });
          const latestAction = actions.sort((a, b) => 
            new Date(b.created_date) - new Date(a.created_date)
          )[0];
          
          return {
            ...c,
            latestAction
          };
        })
      );

      // Only show cases where action was taken against user
      return enriched.filter(c => 
        c.latestAction && 
        ['reject', 'hide', 'warn', 'temp_suspend', 'permaban'].includes(c.latestAction.action_type)
      );
    },
    enabled: !!currentUser
  });

  // Fetch user's existing appeals
  const { data: myAppeals = [] } = useQuery({
    queryKey: ['myAppeals', currentUser?.id],
    queryFn: async () => {
      const appeals = await base44.entities.Appeal.filter({ 
        appellant_user_id: currentUser.id 
      });
      return appeals.sort((a, b) => new Date(b.created_date) - new Date(a.created_date));
    },
    enabled: !!currentUser
  });

  const handleEvidenceUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploadingEvidence(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      setFormData(prev => ({
        ...prev,
        additional_evidence: [...prev.additional_evidence, file_url]
      }));
    } catch (error) {
      console.error("Error uploading evidence:", error);
      alert("Ошибка загрузки файла");
    } finally {
      setUploadingEvidence(false);
    }
  };

  const removeEvidence = (index) => {
    setFormData(prev => ({
      ...prev,
      additional_evidence: prev.additional_evidence.filter((_, i) => i !== index)
    }));
  };

  const submitAppealMutation = useMutation({
    mutationFn: async () => {
      if (!selectedCase) {
        throw new Error("Выберите кейс");
      }

      // Calculate SLA deadline (72 hours for appeals)
      const slaDeadline = new Date();
      slaDeadline.setHours(slaDeadline.getHours() + 72);

      // Determine priority based on original action
      let priority = "medium";
      if (selectedCase.latestAction?.action_type === "permaban") {
        priority = "urgent";
      } else if (selectedCase.latestAction?.action_type === "temp_suspend") {
        priority = "high";
      }

      const appealData = {
        case_id: selectedCase.id,
        original_action_id: selectedCase.latestAction?.id,
        appellant_user_id: currentUser.id,
        appeal_type: formData.appeal_type,
        reason: formData.reason,
        additional_evidence: formData.additional_evidence,
        original_moderator_id: selectedCase.latestAction?.moderator_id,
        status: "pending",
        priority,
        sla_deadline: slaDeadline.toISOString()
      };

      await base44.entities.Appeal.create(appealData);

      // Update case status
      await base44.entities.ModerationCase.update(selectedCase.id, {
        status: "appealed"
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['myCases']);
      queryClient.invalidateQueries(['myAppeals']);
      setSubmitSuccess(true);
      setFormData({
        appeal_type: "",
        reason: "",
        additional_evidence: []
      });
      setSelectedCase(null);
      
      setTimeout(() => {
        setSubmitSuccess(false);
      }, 5000);
    },
    onError: (error) => {
      alert("Ошибка отправки апелляции: " + error.message);
    }
  });

  const handleSubmit = () => {
    if (!formData.appeal_type || !formData.reason.trim() || !selectedCase) {
      alert("Пожалуйста, заполните все обязательные поля и выберите кейс");
      return;
    }

    submitAppealMutation.mutate();
  };

  const getStatusBadge = (status) => {
    const configs = {
      pending: { label: "Ожидает", color: "bg-yellow-100 text-yellow-700", icon: Clock },
      under_review: { label: "На рассмотрении", color: "bg-blue-100 text-blue-700", icon: FileText },
      approved: { label: "Одобрено", color: "bg-green-100 text-green-700", icon: CheckCircle2 },
      rejected: { label: "Отклонено", color: "bg-red-100 text-red-700", icon: X },
      escalated: { label: "Эскалировано", color: "bg-purple-100 text-purple-700", icon: AlertTriangle }
    };
    
    const config = configs[status] || configs.pending;
    const Icon = config.icon;
    
    return (
      <Badge className={config.color}>
        <Icon className="w-3 h-3 mr-1" />
        {config.label}
      </Badge>
    );
  };

  const getDecisionBadge = (decision) => {
    const configs = {
      uphold: { label: "Оставлено в силе", color: "bg-red-100 text-red-700" },
      overturn: { label: "Отменено", color: "bg-green-100 text-green-700" },
      modify: { label: "Изменено", color: "bg-blue-100 text-blue-700" }
    };
    
    const config = configs[decision] || { label: decision, color: "bg-gray-100 text-gray-700" };
    
    return (
      <Badge className={config.color}>
        {config.label}
      </Badge>
    );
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
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold flex items-center gap-3">
          <Shield className="w-8 h-8 text-purple-600" />
          Подать апелляцию
        </h1>
        <p className="text-gray-600 mt-1">
          Если вы считаете, что решение модерации было несправедливым, вы можете подать апелляцию
        </p>
      </div>

      {/* Success Message */}
      <AnimatePresence>
        {submitSuccess && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
          >
            <Alert className="bg-green-50 border-green-200">
              <CheckCircle2 className="w-4 h-4 text-green-600" />
              <AlertDescription className="text-green-900">
                <strong>Апелляция отправлена!</strong> Ваша апелляция будет рассмотрена в течение 72 часов.
              </AlertDescription>
            </Alert>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Info Alert */}
      <Alert className="bg-blue-50 border-blue-200">
        <Info className="w-4 h-4 text-blue-600" />
        <AlertDescription className="text-blue-900">
          <strong>Как работает процесс апелляции:</strong>
          <ul className="list-disc list-inside mt-2 space-y-1 text-sm">
            <li>Апелляция рассматривается другим модератором (не тем, кто принял решение)</li>
            <li>SLA рассмотрения: 72 часа</li>
            <li>Вы получите уведомление о результате</li>
            <li>Решение по апелляции окончательное</li>
          </ul>
        </AlertDescription>
      </Alert>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Submit Form */}
        <Card className="border-none shadow-xl">
          <CardHeader>
            <CardTitle>Новая апелляция</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Select Case */}
            <div>
              <Label>Выберите кейс *</Label>
              <Select 
                value={selectedCase?.id || ""} 
                onValueChange={(value) => {
                  const caseItem = myCases.find(c => c.id === value);
                  setSelectedCase(caseItem);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Выберите кейс для апелляции" />
                </SelectTrigger>
                <SelectContent>
                  {myCases.length === 0 ? (
                    <div className="p-4 text-sm text-gray-500">
                      Нет доступных кейсов для апелляции
                    </div>
                  ) : (
                    myCases.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.type} - {c.latestAction?.action_type} ({new Date(c.created_date).toLocaleDateString('ru-RU')})
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
              
              {selectedCase && (
                <div className="mt-2 p-3 bg-gray-50 rounded-lg">
                  <p className="text-sm text-gray-700">
                    <strong>Тип:</strong> {selectedCase.type}
                  </p>
                  <p className="text-sm text-gray-700">
                    <strong>Действие:</strong> {selectedCase.latestAction?.action_type}
                  </p>
                  <p className="text-sm text-gray-700">
                    <strong>Причина:</strong> {selectedCase.latestAction?.reason || "Не указана"}
                  </p>
                </div>
              )}
            </div>

            {/* Appeal Type */}
            <div>
              <Label>Тип апелляции *</Label>
              <Select 
                value={formData.appeal_type} 
                onValueChange={(value) => setFormData({ ...formData, appeal_type: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Выберите тип" />
                </SelectTrigger>
                <SelectContent>
                  {APPEAL_TYPES.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      <div>
                        <p className="font-medium">{type.label}</p>
                        <p className="text-xs text-gray-500">{type.description}</p>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Reason */}
            <div>
              <Label>Причина апелляции *</Label>
              <Textarea
                value={formData.reason}
                onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                placeholder="Подробно опишите, почему вы считаете решение несправедливым..."
                rows={6}
                maxLength={2000}
              />
              <p className="text-xs text-gray-500 mt-1">{formData.reason.length}/2000</p>
            </div>

            {/* Evidence Upload */}
            <div>
              <Label>Дополнительные доказательства (опционально)</Label>
              <div className="grid grid-cols-3 gap-2 mt-2">
                {formData.additional_evidence.map((url, index) => (
                  <div key={index} className="relative">
                    <img
                      src={url}
                      alt={`Evidence ${index + 1}`}
                      className="w-full aspect-square object-cover rounded-lg"
                    />
                    <button
                      onClick={() => removeEvidence(index)}
                      className="absolute top-1 right-1 bg-red-500 text-white p-1 rounded-full"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
                
                <label className="border-2 border-dashed border-gray-300 rounded-lg aspect-square flex flex-col items-center justify-center cursor-pointer hover:border-purple-400">
                  <Upload className="w-8 h-8 text-gray-400 mb-1" />
                  <span className="text-xs text-gray-500">Загрузить</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleEvidenceUpload}
                    className="hidden"
                    disabled={uploadingEvidence}
                  />
                </label>
              </div>
            </div>

            <Button
              onClick={handleSubmit}
              disabled={!formData.appeal_type || !formData.reason.trim() || !selectedCase || submitAppealMutation.isPending}
              className="w-full bg-gradient-to-r from-purple-500 to-pink-500"
            >
              {submitAppealMutation.isPending ? "Отправка..." : "Отправить апелляцию"}
            </Button>
          </CardContent>
        </Card>

        {/* My Appeals */}
        <Card className="border-none shadow-xl">
          <CardHeader>
            <CardTitle>Мои апелляции ({myAppeals.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 max-h-[600px] overflow-y-auto">
            {myAppeals.length === 0 ? (
              <div className="text-center py-12">
                <FileText className="w-16 h-16 mx-auto mb-4 text-gray-300" />
                <p className="text-gray-600">У вас пока нет апелляций</p>
              </div>
            ) : (
              myAppeals.map((appeal) => (
                <motion.div
                  key={appeal.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  <Card className="border-2">
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <h3 className="font-semibold">
                            {APPEAL_TYPES.find(t => t.value === appeal.appeal_type)?.label}
                          </h3>
                          <p className="text-xs text-gray-500">
                            {new Date(appeal.created_date).toLocaleString('ru-RU')}
                          </p>
                        </div>
                        {getStatusBadge(appeal.status)}
                      </div>

                      <p className="text-sm text-gray-700 mb-2">{appeal.reason}</p>

                      {appeal.decision && (
                        <div className="mt-3 p-3 bg-gray-50 rounded-lg">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-sm font-medium">Решение:</span>
                            {getDecisionBadge(appeal.decision)}
                          </div>
                          {appeal.decision_reason && (
                            <p className="text-sm text-gray-700 mt-2">
                              {appeal.decision_reason}
                            </p>
                          )}
                          {appeal.reviewed_at && (
                            <p className="text-xs text-gray-500 mt-2">
                              Рассмотрено: {new Date(appeal.reviewed_at).toLocaleString('ru-RU')}
                            </p>
                          )}
                        </div>
                      )}

                      {appeal.status === "pending" && appeal.sla_deadline && (
                        <div className="mt-2 flex items-center gap-2 text-xs text-orange-600">
                          <Clock className="w-3 h-3" />
                          <span>
                            Рассмотрение до: {new Date(appeal.sla_deadline).toLocaleString('ru-RU')}
                          </span>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </motion.div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}