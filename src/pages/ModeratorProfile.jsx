import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Shield,
  Award,
  Clock,
  TrendingUp,
  Calendar,
  Globe,
  Camera,
  Edit,
  CheckCircle2,
  X
} from "lucide-react";
import { motion } from "framer-motion";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const SUBROLES = [
  { value: "junior_mod", label: "Junior Moderator", color: "bg-blue-100 text-blue-700" },
  { value: "senior_mod", label: "Senior Moderator", color: "bg-purple-100 text-purple-700" },
  { value: "lead_mod", label: "Lead Moderator", color: "bg-orange-100 text-orange-700" },
  { value: "trust_safety", label: "Trust & Safety", color: "bg-red-100 text-red-700" },
  { value: "admin_review", label: "Admin Review", color: "bg-green-100 text-green-700" }
];

const SKILLS = [
  { value: "content", label: "Контент", icon: "📝" },
  { value: "payments", label: "Платежи", icon: "💳" },
  { value: "coaches", label: "Коучи", icon: "🎓" },
  { value: "kyc", label: "Верификация", icon: "🔍" },
  { value: "reports", label: "Жалобы", icon: "⚠️" },
  { value: "safety", label: "Безопасность", icon: "🛡️" }
];

const LANGUAGES = ["Русский", "English", "Español", "Français", "Deutsch", "中文", "日本語"];

const DAYS = [
  { value: "monday", label: "Пн" },
  { value: "tuesday", label: "Вт" },
  { value: "wednesday", label: "Ср" },
  { value: "thursday", label: "Чт" },
  { value: "friday", label: "Пт" },
  { value: "saturday", label: "Сб" },
  { value: "sunday", label: "Вс" }
];

export default function ModeratorProfile() {
  const queryClient = useQueryClient();
  const [currentUser, setCurrentUser] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [formData, setFormData] = useState({
    subrole: "junior_mod",
    languages: [],
    timezone: "",
    skills: [],
    status: "offline",
    shift_hours: [],
    avatar_url: "",
    bio: ""
  });

  const [newSlot, setNewSlot] = useState({
    day: "monday",
    start_time: "09:00",
    end_time: "17:00"
  });

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    try {
      const user = await base44.auth.me();
      setCurrentUser(user);

      if (user.role !== "admin" && user.role !== "moderator") {
        alert("У вас нет доступа к этой странице");
        window.location.href = "/";
        return;
      }
    } catch (error) {
      console.error("Error loading user:", error);
    }
  };

  const { data: moderatorProfile, isLoading } = useQuery({
    queryKey: ['moderatorProfile', currentUser?.id],
    queryFn: async () => {
      const profiles = await base44.entities.ModeratorProfile.filter({ user_id: currentUser.id });
      if (profiles.length > 0) {
        const profile = profiles[0];
        setFormData({
          subrole: profile.subrole || "junior_mod",
          languages: profile.languages || [],
          timezone: profile.timezone || "",
          skills: profile.skills || [],
          status: profile.status || "offline",
          shift_hours: profile.shift_hours || [],
          avatar_url: profile.avatar_url || "",
          bio: profile.bio || ""
        });
        return profile;
      }
      return null;
    },
    enabled: !!currentUser
  });

  const { data: recentActions = [] } = useQuery({
    queryKey: ['recentActions', currentUser?.id],
    queryFn: async () => {
      const actions = await base44.entities.ModerationAction.filter({ moderator_id: currentUser.id });
      return actions.sort((a, b) => new Date(b.created_date) - new Date(a.created_date)).slice(0, 10);
    },
    enabled: !!currentUser
  });

  const saveProfileMutation = useMutation({
    mutationFn: async () => {
      const data = {
        user_id: currentUser.id,
        ...formData
      };

      if (moderatorProfile) {
        await base44.entities.ModeratorProfile.update(moderatorProfile.id, data);
      } else {
        await base44.entities.ModeratorProfile.create(data);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['moderatorProfile']);
      setIsEditing(false);
    }
  });

  const handlePhotoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploadingPhoto(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      setFormData(prev => ({ ...prev, avatar_url: file_url }));
    } catch (error) {
      console.error("Error uploading photo:", error);
    } finally {
      setUploadingPhoto(false);
    }
  };

  const toggleSkill = (skill) => {
    setFormData(prev => ({
      ...prev,
      skills: prev.skills.includes(skill)
        ? prev.skills.filter(s => s !== skill)
        : [...prev.skills, skill]
    }));
  };

  const toggleLanguage = (lang) => {
    setFormData(prev => ({
      ...prev,
      languages: prev.languages.includes(lang)
        ? prev.languages.filter(l => l !== lang)
        : [...prev.languages, lang]
    }));
  };

  const addSlot = () => {
    setFormData(prev => ({
      ...prev,
      shift_hours: [...prev.shift_hours, { ...newSlot }]
    }));
    setNewSlot({ day: "monday", start_time: "09:00", end_time: "17:00" });
  };

  const removeSlot = (index) => {
    setFormData(prev => ({
      ...prev,
      shift_hours: prev.shift_hours.filter((_, i) => i !== index)
    }));
  };

  if (!currentUser || isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-pulse text-purple-600">
          <Shield className="w-16 h-16 animate-bounce" />
        </div>
      </div>
    );
  }

  const subroleInfo = SUBROLES.find(r => r.value === (moderatorProfile?.subrole || formData.subrole));
  const kpi = moderatorProfile?.kpi_stats || {};

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <Card className="border-none shadow-xl overflow-hidden">
        <div className="h-32 bg-gradient-to-r from-purple-400 via-pink-400 to-orange-400" />
        
        <CardContent className="px-6 py-8 -mt-16">
          <div className="flex items-start gap-6">
            <div className="relative">
              {formData.avatar_url ? (
                <img
                  src={formData.avatar_url}
                  alt="Avatar"
                  className="w-32 h-32 rounded-full border-4 border-white shadow-xl object-cover"
                />
              ) : (
                <div className="w-32 h-32 rounded-full border-4 border-white shadow-xl bg-gradient-to-br from-purple-200 to-pink-200 flex items-center justify-center">
                  <Shield className="w-16 h-16 text-purple-500" />
                </div>
              )}
              {isEditing && (
                <label className="absolute bottom-0 right-0 bg-purple-500 text-white p-2 rounded-full cursor-pointer hover:bg-purple-600 shadow-lg">
                  <Camera className="w-4 h-4" />
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                    disabled={uploadingPhoto}
                  />
                </label>
              )}
            </div>

            <div className="flex-1">
              <div className="flex items-center gap-3 mb-2">
                <h1 className="text-3xl font-bold">{currentUser.full_name}</h1>
                {subroleInfo && (
                  <Badge className={subroleInfo.color}>
                    {subroleInfo.label}
                  </Badge>
                )}
                <Badge className={
                  moderatorProfile?.status === "online" ? "bg-green-100 text-green-700" :
                  moderatorProfile?.status === "on_shift" ? "bg-blue-100 text-blue-700" :
                  moderatorProfile?.status === "away" ? "bg-yellow-100 text-yellow-700" :
                  "bg-gray-100 text-gray-700"
                }>
                  {moderatorProfile?.status || "offline"}
                </Badge>
              </div>
              
              <p className="text-gray-600 mb-3">{currentUser.email}</p>
              
              {moderatorProfile?.bio && !isEditing && (
                <p className="text-gray-700 mb-4">{moderatorProfile.bio}</p>
              )}

              {moderatorProfile?.languages && moderatorProfile.languages.length > 0 && !isEditing && (
                <div className="flex items-center gap-2 mb-3">
                  <Globe className="w-4 h-4 text-gray-500" />
                  <div className="flex flex-wrap gap-2">
                    {moderatorProfile.languages.map((lang, idx) => (
                      <Badge key={idx} variant="outline">{lang}</Badge>
                    ))}
                  </div>
                </div>
              )}

              {moderatorProfile?.skills && moderatorProfile.skills.length > 0 && !isEditing && (
                <div className="flex flex-wrap gap-2">
                  {moderatorProfile.skills.map((skill, idx) => {
                    const skillInfo = SKILLS.find(s => s.value === skill);
                    return (
                      <Badge key={idx} variant="secondary" className="bg-purple-100 text-purple-700">
                        {skillInfo?.icon} {skillInfo?.label}
                      </Badge>
                    );
                  })}
                </div>
              )}

              <div className="mt-4">
                <Button
                  onClick={() => setIsEditing(!isEditing)}
                  variant={isEditing ? "outline" : "default"}
                  className={!isEditing ? "bg-gradient-to-r from-purple-500 to-pink-500" : ""}
                >
                  {isEditing ? (
                    <><X className="w-4 h-4 mr-2" />Отмена</>
                  ) : (
                    <><Edit className="w-4 h-4 mr-2" />Редактировать</>
                  )}
                </Button>
              </div>
            </div>
          </div>

          {/* Edit Form */}
          {isEditing && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              className="mt-6 space-y-4 border-t pt-6"
            >
              <div className="space-y-2">
                <Label>Био</Label>
                <Textarea
                  value={formData.bio}
                  onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                  placeholder="Расскажите о себе..."
                  rows={3}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Часовой пояс</Label>
                  <Input
                    value={formData.timezone}
                    onChange={(e) => setFormData({ ...formData, timezone: e.target.value })}
                    placeholder="Europe/Moscow"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Языки</Label>
                <div className="flex flex-wrap gap-2">
                  {LANGUAGES.map((lang) => (
                    <Badge
                      key={lang}
                      onClick={() => toggleLanguage(lang)}
                      className={`cursor-pointer ${
                        formData.languages.includes(lang)
                          ? "bg-purple-500 text-white"
                          : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                      }`}
                    >
                      {lang}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label>Навыки и зоны ответственности</Label>
                <div className="grid grid-cols-3 gap-2">
                  {SKILLS.map((skill) => (
                    <button
                      key={skill.value}
                      onClick={() => toggleSkill(skill.value)}
                      className={`p-3 rounded-lg border-2 text-left transition-all ${
                        formData.skills.includes(skill.value)
                          ? "border-purple-500 bg-purple-50"
                          : "border-gray-200 hover:border-purple-300"
                      }`}
                    >
                      <span className="text-2xl mr-2">{skill.icon}</span>
                      <span className="text-sm font-medium">{skill.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <Label>Рабочие часы</Label>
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

                {formData.shift_hours.length > 0 && (
                  <div className="space-y-2">
                    {formData.shift_hours.map((slot, index) => (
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

              <Button
                onClick={() => saveProfileMutation.mutate()}
                disabled={saveProfileMutation.isPending}
                className="bg-gradient-to-r from-purple-500 to-pink-500"
              >
                <CheckCircle2 className="w-4 h-4 mr-2" />
                Сохранить изменения
              </Button>
            </motion.div>
          )}
        </CardContent>
      </Card>

      {/* KPI Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="border-none shadow-lg">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-gray-600">Сегодня</p>
              <Clock className="w-5 h-5 text-blue-400" />
            </div>
            <p className="text-3xl font-bold text-blue-600">{kpi.cases_handled_today || 0}</p>
            <p className="text-xs text-gray-500">кейсов обработано</p>
          </CardContent>
        </Card>

        <Card className="border-none shadow-lg">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-gray-600">Неделя</p>
              <Calendar className="w-5 h-5 text-purple-400" />
            </div>
            <p className="text-3xl font-bold text-purple-600">{kpi.cases_handled_week || 0}</p>
            <p className="text-xs text-gray-500">кейсов обработано</p>
          </CardContent>
        </Card>

        <Card className="border-none shadow-lg">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-gray-600">Скорость</p>
              <TrendingUp className="w-5 h-5 text-green-400" />
            </div>
            <p className="text-3xl font-bold text-green-600">{kpi.avg_resolution_time_minutes || 0}</p>
            <p className="text-xs text-gray-500">минут в среднем</p>
          </CardContent>
        </Card>

        <Card className="border-none shadow-lg">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-gray-600">Точность</p>
              <Award className="w-5 h-5 text-orange-400" />
            </div>
            <p className="text-3xl font-bold text-orange-600">{kpi.accuracy_score || 100}%</p>
            <p className="text-xs text-gray-500">успешных решений</p>
            {kpi.accuracy_score && (
              <Progress value={kpi.accuracy_score} className="mt-2 h-1" />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Actions */}
      <Card className="border-none shadow-xl">
        <CardHeader>
          <CardTitle>Последние действия</CardTitle>
        </CardHeader>
        <CardContent>
          {recentActions.length > 0 ? (
            <div className="space-y-3">
              {recentActions.map((action) => (
                <div key={action.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                  <div className="flex-1">
                    <p className="font-medium capitalize">{action.action_type.replace('_', ' ')}</p>
                    <p className="text-sm text-gray-600">Case: {action.case_id?.slice(0, 8)}...</p>
                    {action.reason && (
                      <p className="text-xs text-gray-500 mt-1">{action.reason}</p>
                    )}
                  </div>
                  <p className="text-xs text-gray-400">
                    {new Date(action.created_date).toLocaleString('ru-RU')}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-center text-gray-500 py-8">Действий пока нет</p>
          )}
        </CardContent>
      </Card>

      {/* Training & Certification */}
      {moderatorProfile?.training_completed && moderatorProfile.training_completed.length > 0 && (
        <Card className="border-none shadow-xl">
          <CardHeader>
            <CardTitle>Обучение и сертификация</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {moderatorProfile.training_completed.map((course, idx) => (
                <div key={idx} className="flex items-center gap-3">
                  <CheckCircle2 className="w-5 h-5 text-green-600" />
                  <span>{course}</span>
                </div>
              ))}
              {moderatorProfile.certification_date && (
                <p className="text-sm text-gray-600 mt-4">
                  Последняя аттестация: {new Date(moderatorProfile.certification_date).toLocaleDateString('ru-RU')}
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}