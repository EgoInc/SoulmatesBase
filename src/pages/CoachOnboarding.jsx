import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { 
  Check, 
  ChevronRight, 
  Upload, 
  Camera, 
  X, 
  AlertCircle, 
  Lock,
  CheckCircle2,
  Clock,
  XCircle,
  FileText,
  Shield,
  Settings,
  Award
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { motion, AnimatePresence } from "framer-motion";

const SPECIALTIES = [
  { value: "conflicts", label: "Конфликты в отношениях" },
  { value: "jealousy", label: "Ревность" },
  { value: "cohabitation", label: "Совместное проживание" },
  { value: "intimacy", label: "Интимность" },
  { value: "marriage", label: "Подготовка к браку" },
  { value: "parenting", label: "Родительство" },
  { value: "communication", label: "Коммуникация" },
  { value: "trust", label: "Доверие" }
];

const LANGUAGES = ["Русский", "English", "Español", "Français", "Deutsch", "中文"];

const DOC_TYPES = [
  { value: "passport", label: "Паспорт" },
  { value: "driver_license", label: "Водительские права" },
  { value: "id_card", label: "ID карта" }
];

const FORMATS = [
  { value: "chat", label: "Чат", icon: "💬" },
  { value: "video", label: "Видео", icon: "📹" },
  { value: "audio", label: "Аудио", icon: "🎙️" }
];

const DAYS = [
  { value: "monday", label: "Пн" },
  { value: "tuesday", label: "Вт" },
  { value: "wednesday", label: "Ср" },
  { value: "thursday", label: "Чт" },
  { value: "friday", label: "Пт" },
  { value: "saturday", label: "Сб" },
  { value: "sunday", label: "Вс" }
];

export default function CoachOnboarding() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  
  const [currentUser, setCurrentUser] = useState(null);
  const [currentStep, setCurrentStep] = useState(3);
  const [uploading, setUploading] = useState(false);

  // Step 3 - Qualification
  const [step3Data, setStep3Data] = useState({
    specialties: [],
    languages: [],
    experience_years: "",
    bio_short: "",
    certificates: [],
    video_intro_url: ""
  });

  // Step 6 - Policy
  const [policyAccepted, setPolicyAccepted] = useState(false);

  // Step 7 - Verification
  const [step7Data, setStep7Data] = useState({
    id_doc_type: "",
    id_doc_url: "",
    selfie_url: "",
    consent_flags: []
  });

  // Step 4 - Settings
  const [step4Data, setStep4Data] = useState({
    first_session_free_default: true,
    intro_duration_minutes: 30,
    formats: [],
    weekly_slots: [],
    price_next_session: "",
    payout_provider: "",
    payout_account: ""
  });

  const [newSlot, setNewSlot] = useState({
    day: "monday",
    start_time: "09:00",
    end_time: "17:00"
  });

  useEffect(() => {
    loadUserData();
  }, []);

  const loadUserData = async () => {
    try {
      const user = await base44.auth.me();
      setCurrentUser(user);
    } catch (error) {
      console.error("Error loading user:", error);
    }
  };

  // Queries
  const { data: application, isLoading: appLoading } = useQuery({
    queryKey: ['coachApplication', currentUser?.id],
    queryFn: async () => {
      const apps = await base44.entities.CoachApplication.filter({ user_id: currentUser.id });
      if (apps.length === 0) {
        const newApp = await base44.entities.CoachApplication.create({
          user_id: currentUser.id,
          status: "draft_step3"
        });
        return newApp;
      }
      return apps[0];
    },
    enabled: !!currentUser
  });

  const { data: profileDraft } = useQuery({
    queryKey: ['coachProfileDraft', currentUser?.id],
    queryFn: async () => {
      const drafts = await base44.entities.CoachProfileDraft.filter({ user_id: currentUser.id });
      if (drafts.length > 0) {
        setStep3Data({
          specialties: drafts[0].specialties || [],
          languages: drafts[0].languages || [],
          experience_years: drafts[0].experience_years || "",
          bio_short: drafts[0].bio_short || "",
          certificates: drafts[0].certificates || [],
          video_intro_url: drafts[0].video_intro_url || ""
        });
        return drafts[0];
      }
      return null;
    },
    enabled: !!currentUser
  });

  const { data: policyAcceptance } = useQuery({
    queryKey: ['coachPolicyAcceptance', currentUser?.id],
    queryFn: async () => {
      const policies = await base44.entities.CoachPolicyAcceptance.filter({ user_id: currentUser.id });
      return policies.length > 0 ? policies[0] : null;
    },
    enabled: !!currentUser
  });

  const { data: verification } = useQuery({
    queryKey: ['coachVerification', currentUser?.id],
    queryFn: async () => {
      const verifs = await base44.entities.CoachVerification.filter({ user_id: currentUser.id });
      if (verifs.length > 0) {
        setStep7Data({
          id_doc_type: verifs[0].id_doc_type || "",
          id_doc_url: verifs[0].id_doc_url || "",
          selfie_url: verifs[0].selfie_url || "",
          consent_flags: verifs[0].consent_flags || []
        });
        return verifs[0];
      }
      return null;
    },
    enabled: !!currentUser
  });

  const { data: settings } = useQuery({
    queryKey: ['coachSettings', currentUser?.id],
    queryFn: async () => {
      const sets = await base44.entities.CoachSettings.filter({ user_id: currentUser.id });
      if (sets.length > 0) {
        setStep4Data({
          first_session_free_default: sets[0].first_session_free_default ?? true,
          intro_duration_minutes: sets[0].intro_duration_minutes || 30,
          formats: sets[0].formats || [],
          weekly_slots: sets[0].weekly_slots || [],
          price_next_session: sets[0].price_next_session || "",
          payout_provider: sets[0].payout_provider || "",
          payout_account: sets[0].payout_account || ""
        });
        return sets[0];
      }
      return null;
    },
    enabled: !!currentUser
  });

  // Mutations
  const saveStep3Mutation = useMutation({
    mutationFn: async () => {
      const data = {
        user_id: currentUser.id,
        specialties: step3Data.specialties,
        languages: step3Data.languages,
        experience_years: parseInt(step3Data.experience_years),
        bio_short: step3Data.bio_short,
        certificates: step3Data.certificates,
        video_intro_url: step3Data.video_intro_url
      };

      if (profileDraft) {
        await base44.entities.CoachProfileDraft.update(profileDraft.id, data);
      } else {
        await base44.entities.CoachProfileDraft.create(data);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['coachProfileDraft']);
      setCurrentStep(6);
    }
  });

  const acceptPolicyMutation = useMutation({
    mutationFn: async () => {
      await base44.entities.CoachPolicyAcceptance.create({
        user_id: currentUser.id,
        accepted_at: new Date().toISOString(),
        version: "1.0"
      });

      await base44.entities.CoachApplication.update(application.id, {
        status: "policy_accepted"
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['coachApplication']);
      queryClient.invalidateQueries(['coachPolicyAcceptance']);
      setCurrentStep(7);
    }
  });

  const submitVerificationMutation = useMutation({
    mutationFn: async () => {
      const data = {
        user_id: currentUser.id,
        id_doc_type: step7Data.id_doc_type,
        id_doc_url: step7Data.id_doc_url,
        selfie_url: step7Data.selfie_url,
        consent_flags: step7Data.consent_flags,
        submitted_at: new Date().toISOString()
      };

      if (verification) {
        await base44.entities.CoachVerification.update(verification.id, data);
      } else {
        await base44.entities.CoachVerification.create(data);
      }

      await base44.entities.CoachApplication.update(application.id, {
        status: "submitted_for_review"
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['coachApplication']);
      queryClient.invalidateQueries(['coachVerification']);
      setCurrentStep(4);
    }
  });

  const saveSettingsMutation = useMutation({
    mutationFn: async () => {
      const data = {
        user_id: currentUser.id,
        first_session_free_default: step4Data.first_session_free_default,
        intro_duration_minutes: step4Data.intro_duration_minutes,
        formats: step4Data.formats,
        weekly_slots: step4Data.weekly_slots,
        price_next_session: parseFloat(step4Data.price_next_session),
        payout_provider: step4Data.payout_provider,
        payout_account: step4Data.payout_account
      };

      if (settings) {
        await base44.entities.CoachSettings.update(settings.id, data);
      } else {
        await base44.entities.CoachSettings.create(data);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['coachSettings']);
      alert("Настройки сохранены!");
    }
  });

  // Handlers
  const handleFileUpload = async (e, field) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      
      if (field === "certificate") {
        setStep3Data(prev => ({
          ...prev,
          certificates: [...prev.certificates, file_url]
        }));
      } else if (field === "id_doc") {
        setStep7Data(prev => ({ ...prev, id_doc_url: file_url }));
      } else if (field === "selfie") {
        setStep7Data(prev => ({ ...prev, selfie_url: file_url }));
      }
    } catch (error) {
      console.error("Error uploading file:", error);
    } finally {
      setUploading(false);
    }
  };

  const toggleSpecialty = (specialty) => {
    setStep3Data(prev => ({
      ...prev,
      specialties: prev.specialties.includes(specialty)
        ? prev.specialties.filter(s => s !== specialty)
        : [...prev.specialties, specialty]
    }));
  };

  const toggleLanguage = (lang) => {
    setStep3Data(prev => ({
      ...prev,
      languages: prev.languages.includes(lang)
        ? prev.languages.filter(l => l !== lang)
        : [...prev.languages, lang]
    }));
  };

  const toggleFormat = (format) => {
    setStep4Data(prev => ({
      ...prev,
      formats: prev.formats.includes(format)
        ? prev.formats.filter(f => f !== format)
        : [...prev.formats, format]
    }));
  };

  const addSlot = () => {
    setStep4Data(prev => ({
      ...prev,
      weekly_slots: [...prev.weekly_slots, { ...newSlot }]
    }));
    setNewSlot({ day: "monday", start_time: "09:00", end_time: "17:00" });
  };

  const removeSlot = (index) => {
    setStep4Data(prev => ({
      ...prev,
      weekly_slots: prev.weekly_slots.filter((_, i) => i !== index)
    }));
  };

  const toggleConsent = (flag) => {
    setStep7Data(prev => ({
      ...prev,
      consent_flags: prev.consent_flags.includes(flag)
        ? prev.consent_flags.filter(f => f !== flag)
        : [...prev.consent_flags, flag]
    }));
  };

  const canAccessStep = (step) => {
    if (!application) return false;
    
    const status = application.status;
    
    if (step === 3) return true;
    if (step === 6) return status !== "not_started";
    if (step === 7) return status === "policy_accepted" || status === "submitted_for_review" || status === "approved" || status === "rejected";
    if (step === 4) return status === "submitted_for_review" || status === "approved" || status === "rejected";
    
    return false;
  };

  const getStepIcon = (step) => {
    if (!application) return Clock;
    
    if (step === 3 && profileDraft) return CheckCircle2;
    if (step === 6 && policyAcceptance) return CheckCircle2;
    if (step === 7 && verification) return CheckCircle2;
    if (step === 4 && settings) return CheckCircle2;
    
    if (!canAccessStep(step)) return Lock;
    
    return Clock;
  };

  const getStatusBadge = () => {
    if (!application) return null;
    
    const status = application.status;
    
    if (status === "submitted_for_review") {
      return (
        <Badge className="bg-blue-100 text-blue-700">
          <Clock className="w-3 h-3 mr-1" />
          На модерации
        </Badge>
      );
    }
    
    if (status === "approved") {
      return (
        <Badge className="bg-green-100 text-green-700">
          <CheckCircle2 className="w-3 h-3 mr-1" />
          Одобрено
        </Badge>
      );
    }
    
    if (status === "rejected") {
      return (
        <Badge className="bg-red-100 text-red-700">
          <XCircle className="w-3 h-3 mr-1" />
          Отклонено
        </Badge>
      );
    }
    
    return null;
  };

  if (appLoading || !currentUser) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-pulse text-purple-600">
          <Award className="w-16 h-16 animate-bounce" />
        </div>
      </div>
    );
  }

  const step3Valid = step3Data.specialties.length > 0 && 
                     step3Data.languages.length > 0 && 
                     step3Data.experience_years && 
                     step3Data.bio_short && 
                     step3Data.bio_short.length <= 300;

  const step7Valid = step7Data.id_doc_type && 
                     step7Data.id_doc_url && 
                     step7Data.selfie_url && 
                     step7Data.consent_flags.includes("data_processing");

  const step4Valid = step4Data.formats.length > 0 && 
                     step4Data.price_next_session && 
                     step4Data.payout_provider && 
                     step4Data.payout_account;

  const progressPercentage = () => {
    let completed = 0;
    if (profileDraft) completed += 25;
    if (policyAcceptance) completed += 25;
    if (verification) completed += 25;
    if (settings) completed += 25;
    return completed;
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      {/* Header */}
      <div className="text-center space-y-4">
        <h1 className="text-4xl font-bold">Онбординг коуча</h1>
        <p className="text-gray-600">Добро пожаловать в программу Relationship Coach</p>
        {getStatusBadge()}
        
        <div className="max-w-md mx-auto space-y-2">
          <Progress value={progressPercentage()} className="h-2" />
          <p className="text-sm text-gray-500">{progressPercentage()}% завершено</p>
        </div>
      </div>

      {/* Rejection Alert */}
      {application?.status === "rejected" && (
        <Alert className="bg-red-50 border-red-200">
          <AlertCircle className="w-4 h-4 text-red-600" />
          <AlertDescription className="text-red-800">
            <strong>Заявка отклонена:</strong> {application.rejection_reason || "Не указана причина"}
            <br />
            <span className="text-sm">Вы можете исправить данные и отправить заявку повторно.</span>
          </AlertDescription>
        </Alert>
      )}

      {/* Stepper */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { step: 3, label: "Квалификация", icon: Award },
          { step: 6, label: "Политика", icon: FileText },
          { step: 7, label: "Верификация", icon: Shield },
          { step: 4, label: "Настройки", icon: Settings }
        ].map(({ step, label, icon: Icon }) => {
          const StepIcon = getStepIcon(step);
          const isActive = currentStep === step;
          const isAccessible = canAccessStep(step);
          
          return (
            <button
              key={step}
              onClick={() => isAccessible && setCurrentStep(step)}
              disabled={!isAccessible}
              className={`p-4 rounded-xl border-2 transition-all ${
                isActive 
                  ? "border-purple-500 bg-purple-50" 
                  : isAccessible
                  ? "border-gray-200 hover:border-purple-300"
                  : "border-gray-100 bg-gray-50 cursor-not-allowed"
              }`}
            >
              <div className="flex flex-col items-center gap-2">
                <StepIcon className={`w-6 h-6 ${isActive ? "text-purple-600" : isAccessible ? "text-gray-600" : "text-gray-400"}`} />
                <span className={`text-sm font-medium ${isActive ? "text-purple-900" : isAccessible ? "text-gray-900" : "text-gray-400"}`}>
                  {label}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Step Content */}
      <AnimatePresence mode="wait">
        {/* Step 3 - Qualification */}
        {currentStep === 3 && (
          <motion.div
            key="step3"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
          >
            <Card className="border-none shadow-xl">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Award className="w-6 h-6 text-purple-600" />
                  Шаг 3: Квалификация
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Specialties */}
                <div className="space-y-3">
                  <Label>Специализации *</Label>
                  <div className="grid grid-cols-2 gap-2">
                    {SPECIALTIES.map((spec) => (
                      <Badge
                        key={spec.value}
                        onClick={() => toggleSpecialty(spec.value)}
                        className={`cursor-pointer transition-all justify-center py-2 ${
                          step3Data.specialties.includes(spec.value)
                            ? "bg-gradient-to-r from-purple-500 to-pink-500 text-white"
                            : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                        }`}
                      >
                        {step3Data.specialties.includes(spec.value) && <Check className="w-3 h-3 mr-1" />}
                        {spec.label}
                      </Badge>
                    ))}
                  </div>
                </div>

                {/* Languages */}
                <div className="space-y-3">
                  <Label>Языки консультирования *</Label>
                  <div className="flex flex-wrap gap-2">
                    {LANGUAGES.map((lang) => (
                      <Badge
                        key={lang}
                        onClick={() => toggleLanguage(lang)}
                        className={`cursor-pointer transition-all ${
                          step3Data.languages.includes(lang)
                            ? "bg-gradient-to-r from-purple-500 to-pink-500 text-white"
                            : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                        }`}
                      >
                        {step3Data.languages.includes(lang) && <Check className="w-3 h-3 mr-1" />}
                        {lang}
                      </Badge>
                    ))}
                  </div>
                </div>

                {/* Experience */}
                <div className="space-y-2">
                  <Label>Опыт работы (лет) *</Label>
                  <Input
                    type="number"
                    min="0"
                    value={step3Data.experience_years}
                    onChange={(e) => setStep3Data({ ...step3Data, experience_years: e.target.value })}
                    placeholder="Например: 5"
                  />
                </div>

                {/* Bio */}
                <div className="space-y-2">
                  <Label>Краткое био (до 300 символов) *</Label>
                  <Textarea
                    value={step3Data.bio_short}
                    onChange={(e) => setStep3Data({ ...step3Data, bio_short: e.target.value })}
                    placeholder="Расскажите о вашем подходе к работе с парами..."
                    rows={4}
                    maxLength={300}
                  />
                  <p className="text-xs text-gray-500">{step3Data.bio_short.length}/300</p>
                </div>

                {/* Certificates */}
                <div className="space-y-3">
                  <Label>Сертификаты/Дипломы</Label>
                  <div className="grid grid-cols-3 gap-3">
                    {step3Data.certificates.map((cert, index) => (
                      <div key={index} className="relative">
                        <img src={cert} alt="Certificate" className="w-full aspect-square object-cover rounded-lg" />
                        <button
                          onClick={() => setStep3Data(prev => ({ ...prev, certificates: prev.certificates.filter((_, i) => i !== index) }))}
                          className="absolute top-1 right-1 bg-red-500 text-white p-1 rounded-full"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                    <label className="border-2 border-dashed border-gray-300 rounded-lg aspect-square flex flex-col items-center justify-center cursor-pointer hover:border-purple-400">
                      <Upload className="w-8 h-8 text-gray-400 mb-2" />
                      <span className="text-xs text-gray-500">Загрузить</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleFileUpload(e, "certificate")}
                        className="hidden"
                        disabled={uploading}
                      />
                    </label>
                  </div>
                </div>

                <Button
                  onClick={() => saveStep3Mutation.mutate()}
                  disabled={!step3Valid || saveStep3Mutation.isPending}
                  className="w-full bg-gradient-to-r from-purple-500 to-pink-500"
                >
                  Сохранить и продолжить
                  <ChevronRight className="w-4 h-4 ml-2" />
                </Button>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Step 6 - Policy */}
        {currentStep === 6 && (
          <motion.div
            key="step6"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
          >
            <Card className="border-none shadow-xl">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="w-6 h-6 text-purple-600" />
                  Шаг 6: Политика и этика
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="bg-purple-50 rounded-xl p-6 space-y-4">
                  <h3 className="text-lg font-semibold text-purple-900">Миссия платформы Soulmates</h3>
                  <p className="text-gray-700">
                    Наша цель — помогать парам строить здоровые, счастливые и долговременные отношения. 
                    Мы верим в силу профессиональной поддержки и создаём пространство, где пары могут расти вместе.
                  </p>

                  <h3 className="text-lg font-semibold text-purple-900 mt-6">Правила и этика</h3>
                  <ul className="space-y-2 text-gray-700">
                    <li className="flex items-start gap-2">
                      <Check className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                      <span>Конфиденциальность: Все данные клиентов строго конфиденциальны</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                      <span>Профессионализм: Поддерживать высокие стандарты в работе</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                      <span>Границы: Не допускать личных отношений с клиентами</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                      <span>Честность: Не давать ложных обещаний или гарантий</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                      <span>Безопасность: Направлять клиентов к специалистам при необходимости</span>
                    </li>
                  </ul>

                  <h3 className="text-lg font-semibold text-purple-900 mt-6">Запреты</h3>
                  <ul className="space-y-2 text-gray-700">
                    <li className="flex items-start gap-2">
                      <XCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                      <span>Запрещено вступать в личные отношения с клиентами</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <XCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                      <span>Запрещено разглашать информацию о клиентах третьим лицам</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <XCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                      <span>Запрещено проводить консультации в состоянии алкогольного опьянения</span>
                    </li>
                  </ul>
                </div>

                <div className="flex items-start gap-3 p-4 bg-white border-2 border-purple-200 rounded-xl">
                  <Checkbox
                    id="policy"
                    checked={policyAccepted}
                    onCheckedChange={setPolicyAccepted}
                  />
                  <label htmlFor="policy" className="text-sm text-gray-700 cursor-pointer">
                    Я прочитал(а) и принимаю правила платформы, обязуюсь соблюдать этические нормы и конфиденциальность клиентов
                  </label>
                </div>

                <Button
                  onClick={() => acceptPolicyMutation.mutate()}
                  disabled={!policyAccepted || acceptPolicyMutation.isPending}
                  className="w-full bg-gradient-to-r from-purple-500 to-pink-500"
                >
                  Принять и продолжить
                  <ChevronRight className="w-4 h-4 ml-2" />
                </Button>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Step 7 - Verification */}
        {currentStep === 7 && (
          <motion.div
            key="step7"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
          >
            <Card className="border-none shadow-xl">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Shield className="w-6 h-6 text-purple-600" />
                  Шаг 7: Верификация личности
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <Alert className="bg-blue-50 border-blue-200">
                  <AlertCircle className="w-4 h-4 text-blue-600" />
                  <AlertDescription className="text-blue-800">
                    Верификация необходима для безопасности клиентов и подтверждения вашей личности
                  </AlertDescription>
                </Alert>

                {/* Doc Type */}
                <div className="space-y-2">
                  <Label>Тип документа *</Label>
                  <Select value={step7Data.id_doc_type} onValueChange={(value) => setStep7Data({ ...step7Data, id_doc_type: value })}>
                    <SelectTrigger>
                      <SelectValue placeholder="Выберите тип документа" />
                    </SelectTrigger>
                    <SelectContent>
                      {DOC_TYPES.map((type) => (
                        <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* ID Document */}
                <div className="space-y-2">
                  <Label>Фото документа *</Label>
                  {step7Data.id_doc_url ? (
                    <div className="relative">
                      <img src={step7Data.id_doc_url} alt="Document" className="w-full max-w-md rounded-lg" />
                      <button
                        onClick={() => setStep7Data({ ...step7Data, id_doc_url: "" })}
                        className="absolute top-2 right-2 bg-red-500 text-white p-2 rounded-full"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <label className="border-2 border-dashed border-gray-300 rounded-lg p-8 flex flex-col items-center cursor-pointer hover:border-purple-400">
                      <Upload className="w-12 h-12 text-gray-400 mb-2" />
                      <span className="text-sm text-gray-500">Загрузите фото документа</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleFileUpload(e, "id_doc")}
                        className="hidden"
                        disabled={uploading}
                      />
                    </label>
                  )}
                </div>

                {/* Selfie */}
                <div className="space-y-2">
                  <Label>Селфи с документом *</Label>
                  {step7Data.selfie_url ? (
                    <div className="relative">
                      <img src={step7Data.selfie_url} alt="Selfie" className="w-full max-w-md rounded-lg" />
                      <button
                        onClick={() => setStep7Data({ ...step7Data, selfie_url: "" })}
                        className="absolute top-2 right-2 bg-red-500 text-white p-2 rounded-full"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <label className="border-2 border-dashed border-gray-300 rounded-lg p-8 flex flex-col items-center cursor-pointer hover:border-purple-400">
                      <Camera className="w-12 h-12 text-gray-400 mb-2" />
                      <span className="text-sm text-gray-500">Загрузите селфи с документом</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleFileUpload(e, "selfie")}
                        className="hidden"
                        disabled={uploading}
                      />
                    </label>
                  )}
                </div>

                {/* Consents */}
                <div className="space-y-3">
                  <Label>Согласия *</Label>
                  <div className="space-y-2">
                    <div className="flex items-start gap-3 p-3 bg-white border rounded-lg">
                      <Checkbox
                        id="data_processing"
                        checked={step7Data.consent_flags.includes("data_processing")}
                        onCheckedChange={() => toggleConsent("data_processing")}
                      />
                      <label htmlFor="data_processing" className="text-sm cursor-pointer">
                        Я даю согласие на обработку персональных данных
                      </label>
                    </div>
                    <div className="flex items-start gap-3 p-3 bg-white border rounded-lg">
                      <Checkbox
                        id="identity_verification"
                        checked={step7Data.consent_flags.includes("identity_verification")}
                        onCheckedChange={() => toggleConsent("identity_verification")}
                      />
                      <label htmlFor="identity_verification" className="text-sm cursor-pointer">
                        Я подтверждаю, что предоставленные документы подлинные
                      </label>
                    </div>
                  </div>
                </div>

                <Button
                  onClick={() => submitVerificationMutation.mutate()}
                  disabled={!step7Valid || submitVerificationMutation.isPending}
                  className="w-full bg-gradient-to-r from-purple-500 to-pink-500"
                >
                  Отправить на модерацию
                  <ChevronRight className="w-4 h-4 ml-2" />
                </Button>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Step 4 - Settings */}
        {currentStep === 4 && (
          <motion.div
            key="step4"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
          >
            <Card className="border-none shadow-xl">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Settings className="w-6 h-6 text-purple-600" />
                  Шаг 4: Настройка консультаций
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                {application?.status === "submitted_for_review" && (
                  <Alert className="bg-blue-50 border-blue-200">
                    <Clock className="w-4 h-4 text-blue-600" />
                    <AlertDescription className="text-blue-800">
                      Ваш профиль на модерации. Настройки можно заполнить сейчас, но профиль будет виден парам только после одобрения.
                    </AlertDescription>
                  </Alert>
                )}

                {/* Formats */}
                <div className="space-y-3">
                  <Label>Форматы консультаций *</Label>
                  <div className="grid grid-cols-3 gap-3">
                    {FORMATS.map((format) => (
                      <button
                        key={format.value}
                        onClick={() => toggleFormat(format.value)}
                        className={`p-4 rounded-xl border-2 transition-all ${
                          step4Data.formats.includes(format.value)
                            ? "border-purple-500 bg-purple-50"
                            : "border-gray-200 hover:border-purple-300"
                        }`}
                      >
                        <div className="text-3xl mb-2">{format.icon}</div>
                        <p className="font-medium">{format.label}</p>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Intro Duration */}
                <div className="space-y-2">
                  <Label>Длительность интро-сессии (минут)</Label>
                  <Input
                    type="number"
                    value={step4Data.intro_duration_minutes}
                    onChange={(e) => setStep4Data({ ...step4Data, intro_duration_minutes: parseInt(e.target.value) })}
                    placeholder="30"
                  />
                </div>

                {/* Price */}
                <div className="space-y-2">
                  <Label>Стоимость последующих сессий (₽) *</Label>
                  <Input
                    type="number"
                    value={step4Data.price_next_session}
                    onChange={(e) => setStep4Data({ ...step4Data, price_next_session: e.target.value })}
                    placeholder="3000"
                  />
                </div>

                {/* Weekly Slots */}
                <div className="space-y-3">
                  <Label>Рабочие слоты</Label>
                  
                  <div className="grid grid-cols-4 gap-3">
                    <Select value={newSlot.day} onValueChange={(value) => setNewSlot({ ...newSlot, day: value })}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {DAYS.map((day) => (
                          <SelectItem key={day.value} value={day.value}>{day.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Input
                      type="time"
                      value={newSlot.start_time}
                      onChange={(e) => setNewSlot({ ...newSlot, start_time: e.target.value })}
                    />
                    <Input
                      type="time"
                      value={newSlot.end_time}
                      onChange={(e) => setNewSlot({ ...newSlot, end_time: e.target.value })}
                    />
                    <Button onClick={addSlot} variant="outline">
                      Добавить
                    </Button>
                  </div>

                  {step4Data.weekly_slots.length > 0 && (
                    <div className="space-y-2">
                      {step4Data.weekly_slots.map((slot, index) => (
                        <div key={index} className="flex items-center gap-2 p-3 bg-purple-50 rounded-lg">
                          <span className="flex-1">
                            {DAYS.find(d => d.value === slot.day)?.label}: {slot.start_time} - {slot.end_time}
                          </span>
                          <button onClick={() => removeSlot(index)} className="text-red-600 hover:text-red-700">
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Payout */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Платёжный провайдер *</Label>
                    <Input
                      value={step4Data.payout_provider}
                      onChange={(e) => setStep4Data({ ...step4Data, payout_provider: e.target.value })}
                      placeholder="Например: Тинькофф"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Номер счёта *</Label>
                    <Input
                      value={step4Data.payout_account}
                      onChange={(e) => setStep4Data({ ...step4Data, payout_account: e.target.value })}
                      placeholder="Номер карты или счёта"
                    />
                  </div>
                </div>

                <Button
                  onClick={() => saveSettingsMutation.mutate()}
                  disabled={!step4Valid || saveSettingsMutation.isPending}
                  className="w-full bg-gradient-to-r from-purple-500 to-pink-500"
                >
                  Сохранить настройки
                </Button>

                {application?.status === "approved" && (
                  <Button
                    onClick={() => navigate(createPageUrl("CoachDashboard"))}
                    variant="outline"
                    className="w-full"
                  >
                    Перейти в кабинет коуча
                  </Button>
                )}
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}