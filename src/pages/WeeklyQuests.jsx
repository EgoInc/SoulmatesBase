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
import { Sparkles, Check, RefreshCw, Trophy, Zap, Heart, Camera, X, Lock, Eye, Calendar, AlertCircle } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const DIFFICULTY_CONFIG = {
  easy: { label: "Легко", color: "bg-green-100 text-green-700", points: 30 },
  medium: { label: "Средне", color: "bg-yellow-100 text-yellow-700", points: 50 },
  hard: { label: "Сложно", color: "bg-orange-100 text-orange-700", points: 80 }
};

const VISIBILITY_OPTIONS = [
  { value: "after_week", label: "Через неделю", icon: "📅" },
  { value: "after_month", label: "Через месяц", icon: "🗓️" },
  { value: "on_anniversary", label: "На годовщину", icon: "🎂" },
  { value: "after_wedding", label: "После свадьбы", icon: "💒" },
  { value: "on_breakup", label: "При расставании", icon: "💔" }
];

export default function WeeklyQuests() {
  const queryClient = useQueryClient();
  const [userProfile, setUserProfile] = useState(null);
  const [couple, setCouple] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [generating, setGenerating] = useState(false);
  
  // Completion dialog states
  const [showCompletionDialog, setShowCompletionDialog] = useState(false);
  const [selectedQuest, setSelectedQuest] = useState(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [completionData, setCompletionData] = useState({
    photo_report_url: "",
    personal_feelings: "",
    personal_visibility: "after_week",
    shared_feelings: ""
  });

  useEffect(() => {
    loadUserData();
  }, []);

  const loadUserData = async () => {
    try {
      const user = await base44.auth.me();
      setCurrentUser(user);
      
      const profiles = await base44.entities.UserProfile.filter({ user_id: user.id });
      
      if (profiles.length > 0) {
        setUserProfile(profiles[0]);
        
        if (profiles[0].couple_id) {
          const couples = await base44.entities.Couple.filter({ id: profiles[0].couple_id });
          if (couples.length > 0) {
            setCouple(couples[0]);
          }
        }
      }
    } catch (error) {
      console.error("Error loading user data:", error);
    }
  };

  const getCurrentWeek = () => {
    const now = new Date();
    const start = new Date(now.getFullYear(), 0, 1);
    const diff = now - start;
    const oneWeek = 1000 * 60 * 60 * 24 * 7;
    return Math.floor(diff / oneWeek);
  };

  const { data: quests = [], isLoading } = useQuery({
    queryKey: ['weeklyQuests', couple?.id, getCurrentWeek()],
    queryFn: async () => {
      const currentWeek = getCurrentWeek();
      const currentYear = new Date().getFullYear();
      
      const weekQuests = await base44.entities.WeeklyQuest.filter({ 
        couple_id: couple.id,
        week_number: currentWeek,
        year: currentYear
      });
      
      return weekQuests.sort((a, b) => a.created_date - b.created_date);
    },
    enabled: !!couple?.id
  });

  const generateQuestsMutation = useMutation({
    mutationFn: async () => {
      if (!couple) return;
      
      const daysTogeter = couple.relationship_start 
        ? Math.floor((new Date() - new Date(couple.relationship_start)) / (1000 * 60 * 60 * 24))
        : 0;

      const allQuests = await base44.entities.WeeklyQuest.filter({ couple_id: couple.id });
      const completedQuests = allQuests.filter(q => q.status === "completed");
      const recentQuestTypes = allQuests.slice(-10).map(q => q.quest_type);

      const prompt = `You are an AI relationship coach creating personalized weekly quests for couples.

Couple Information:
- Together for: ${daysTogeter} days
- Shared interests: ${couple.interests?.join(", ") || "Not specified"}
- Recently completed quests: ${completedQuests.slice(-5).map(q => q.quest_text).join("; ") || "None yet"}
- Quest types they've done: ${recentQuestTypes.join(", ") || "None yet"}

Create 3 unique, personalized weekly quests that:
1. Match their interests and relationship stage
2. Are different from their recent quests
3. Vary in difficulty (1 easy, 1 medium, 1 hard)
4. Include different quest types (home, outdoor, creative, communication, adventure)
5. Are achievable within a week
6. Strengthen their emotional connection

For each quest provide:
- quest_text: A clear, motivational title (1 sentence)
- quest_description: Detailed instructions and why it matters (2-3 sentences)
- quest_type: "home", "outdoor", "creative", "communication", or "adventure"
- difficulty: "easy", "medium", or "hard"

Make them personal, fun, and relationship-strengthening!`;

      const response = await base44.integrations.Core.InvokeLLM({
        prompt,
        response_json_schema: {
          type: "object",
          properties: {
            quests: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  quest_text: { type: "string" },
                  quest_description: { type: "string" },
                  quest_type: { type: "string", enum: ["home", "outdoor", "creative", "communication", "adventure"] },
                  difficulty: { type: "string", enum: ["easy", "medium", "hard"] }
                }
              }
            }
          }
        }
      });

      const currentWeek = getCurrentWeek();
      const currentYear = new Date().getFullYear();

      for (const quest of response.quests) {
        await base44.entities.WeeklyQuest.create({
          couple_id: couple.id,
          quest_text: quest.quest_text,
          quest_description: quest.quest_description,
          quest_type: quest.quest_type,
          difficulty: quest.difficulty,
          ai_generated: true,
          week_number: currentWeek,
          year: currentYear,
          status: "active",
          points_earned: DIFFICULTY_CONFIG[quest.difficulty].points
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['weeklyQuests']);
    }
  });

  const handlePhotoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploadingPhoto(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      setCompletionData(prev => ({ ...prev, photo_report_url: file_url }));
    } catch (error) {
      console.error("Error uploading photo:", error);
      alert("Ошибка при загрузке фото. Попробуйте снова.");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const calculateVisibilityDate = (visibility) => {
    const now = new Date();
    
    switch (visibility) {
      case "after_week":
        return new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();
      case "after_month":
        return new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString();
      case "on_anniversary":
        if (couple?.relationship_start) {
          const nextAnniversary = new Date(couple.relationship_start);
          nextAnniversary.setFullYear(now.getFullYear() + 1);
          if (nextAnniversary < now) {
            nextAnniversary.setFullYear(nextAnniversary.getFullYear() + 1);
          }
          return nextAnniversary.toISOString();
        }
        return null;
      case "after_wedding":
        return couple?.wedding_date ? new Date(couple.wedding_date).toISOString() : null;
      case "on_breakup":
        return null; // Will be triggered manually on breakup
      default:
        return null;
    }
  };

  const completeQuestMutation = useMutation({
    mutationFn: async () => {
      const quest = selectedQuest;
      const isUser1 = couple.user1_id === currentUser.id;
      
      // Calculate visibility date
      const visibilityDate = calculateVisibilityDate(completionData.personal_visibility);
      
      // Prepare update data
      const updateData = {
        status: "completed",
        completed_at: new Date().toISOString(),
        photo_report_url: completionData.photo_report_url,
        shared_feelings: completionData.shared_feelings
      };
      
      // Add personal feelings based on who is completing
      if (isUser1) {
        updateData.user1_feelings = completionData.personal_feelings;
        updateData.user1_feelings_visibility = completionData.personal_visibility;
        updateData.user1_feelings_visible_at = visibilityDate;
        updateData.user1_feelings_revealed = false;
      } else {
        updateData.user2_feelings = completionData.personal_feelings;
        updateData.user2_feelings_visibility = completionData.personal_visibility;
        updateData.user2_feelings_visible_at = visibilityDate;
        updateData.user2_feelings_revealed = false;
      }
      
      // Update quest
      await base44.entities.WeeklyQuest.update(quest.id, updateData);

      // Award points and update couple
      if (couple) {
        const newPoints = (couple.love_points || 0) + quest.points_earned;
        await base44.entities.Couple.update(couple.id, {
          love_points: newPoints,
          last_activity_date: new Date().toISOString().split('T')[0]
        });

        // Add entry to passport
        await base44.entities.LovePassportEntry.create({
          couple_id: couple.id,
          title: `Квест: ${quest.quest_text}`,
          description: quest.quest_description,
          entry_date: new Date().toISOString().split('T')[0],
          type: "quest",
          photos: [completionData.photo_report_url],
          stamps: [`Weekly Quest - ${quest.difficulty}`]
        });

        // Check for streak achievement
        const completedCount = quests.filter(q => q.status === "completed").length + 1;
        if (completedCount === 10) {
          await base44.entities.LoveTrophy.create({
            couple_id: couple.id,
            code: "challenge_accepted",
            title: "Challenge Accepted",
            description: "Выполнено 10 Weekly Quests",
            icon: "🎯",
            rarity: "rare",
            awarded_at: new Date().toISOString(),
            points_earned: 200
          });
          
          await base44.entities.Couple.update(couple.id, {
            love_points: newPoints + 200
          });
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['weeklyQuests']);
      queryClient.invalidateQueries(['couple']);
      queryClient.invalidateQueries(['loveTrophies']);
      setShowCompletionDialog(false);
      setSelectedQuest(null);
      setCompletionData({
        photo_report_url: "",
        personal_feelings: "",
        personal_visibility: "after_week",
        shared_feelings: ""
      });
    }
  });

  const handleGenerateQuests = async () => {
    setGenerating(true);
    try {
      await generateQuestsMutation.mutateAsync();
    } catch (error) {
      console.error("Error generating quests:", error);
      alert("Ошибка при генерации квестов. Попробуйте снова.");
    } finally {
      setGenerating(false);
    }
  };

  const handleOpenCompletionDialog = (quest) => {
    setSelectedQuest(quest);
    setShowCompletionDialog(true);
    setCompletionData({
      photo_report_url: "",
      personal_feelings: "",
      personal_visibility: "after_week",
      shared_feelings: ""
    });
  };

  const canShowPersonalFeelings = (quest, isOwnFeelings) => {
    if (!quest) return false;
    
    const isUser1 = couple.user1_id === currentUser.id;
    
    if (isOwnFeelings) {
      // Always show own feelings
      return true;
    }
    
    // Check partner's feelings
    if (isUser1) {
      return quest.user2_feelings_revealed;
    } else {
      return quest.user1_feelings_revealed;
    }
  };

  const getPartnerFeelingsVisibility = (quest) => {
    if (!quest) return null;
    
    const isUser1 = couple.user1_id === currentUser.id;
    const partnerVisibility = isUser1 ? quest.user2_feelings_visibility : quest.user1_feelings_visibility;
    const partnerVisibleAt = isUser1 ? quest.user2_feelings_visible_at : quest.user1_feelings_visible_at;
    
    return {
      visibility: partnerVisibility,
      visibleAt: partnerVisibleAt,
      option: VISIBILITY_OPTIONS.find(o => o.value === partnerVisibility)
    };
  };

  if (isLoading || !couple) {
    return (
      <div className="flex items-center justify-center min-h-[70vh]">
        <div className="animate-pulse text-pink-600">
          <Sparkles className="w-16 h-16 animate-bounce" />
        </div>
      </div>
    );
  }

  const activeQuests = quests.filter(q => q.status === "active");
  const completedQuests = quests.filter(q => q.status === "completed");
  const completionRate = quests.length > 0 ? (completedQuests.length / quests.length) * 100 : 0;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="text-center space-y-2">
        <h1 className="text-4xl font-bold flex items-center justify-center gap-3">
          <Sparkles className="w-10 h-10 text-purple-500" />
          Weekly Quests
        </h1>
        <p className="text-gray-600 text-lg">
          AI-генерируемые задания для укрепления отношений
        </p>
      </div>

      {/* Progress Card */}
      {quests.length > 0 && (
        <Card className="border-none shadow-xl bg-gradient-to-r from-purple-50 to-pink-50">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-2xl font-bold text-gray-900">
                  {completedQuests.length} / {quests.length}
                </h3>
                <p className="text-gray-600">Завершено на этой неделе</p>
              </div>
              <div className="text-4xl">
                {completionRate === 100 ? "🏆" : completionRate >= 66 ? "⭐" : completionRate >= 33 ? "💪" : "🎯"}
              </div>
            </div>
            <Progress value={completionRate} className="h-3" />
          </CardContent>
        </Card>
      )}

      {/* Generate Button */}
      {quests.length === 0 && (
        <Card className="border-none shadow-xl p-12 text-center">
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
          >
            <div className="w-24 h-24 mx-auto mb-6 bg-gradient-to-br from-purple-400 to-pink-400 rounded-full flex items-center justify-center">
              <Sparkles className="w-12 h-12 text-white" />
            </div>
            <h2 className="text-3xl font-bold mb-3">Получите персональные квесты</h2>
            <p className="text-gray-600 max-w-md mx-auto mb-6">
              Наш AI проанализирует ваши интересы и создаст 3 уникальных задания специально для вас двоих
            </p>
            <Button
              onClick={handleGenerateQuests}
              disabled={generating}
              size="lg"
              className="bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600"
            >
              {generating ? (
                <>
                  <RefreshCw className="w-5 h-5 mr-2 animate-spin" />
                  Генерация...
                </>
              ) : (
                <>
                  <Sparkles className="w-5 h-5 mr-2" />
                  Сгенерировать квесты
                </>
              )}
            </Button>
          </motion.div>
        </Card>
      )}

      {/* Active Quests */}
      {activeQuests.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-xl font-semibold">Активные квесты</h2>
          <div className="space-y-4">
            <AnimatePresence>
              {activeQuests.map((quest, index) => {
                const difficultyInfo = DIFFICULTY_CONFIG[quest.difficulty];
                
                return (
                  <motion.div
                    key={quest.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                    transition={{ delay: index * 0.1 }}
                  >
                    <Card className="border-none shadow-lg hover:shadow-xl transition-all">
                      <CardContent className="p-6">
                        <div className="flex items-start justify-between mb-4">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-2">
                              <Badge className={difficultyInfo.color}>
                                {difficultyInfo.label}
                              </Badge>
                              <Badge variant="outline" className="capitalize">
                                {quest.quest_type === "home" ? "🏠 Дома" :
                                 quest.quest_type === "outdoor" ? "🌳 На улице" :
                                 quest.quest_type === "creative" ? "🎨 Творчество" :
                                 quest.quest_type === "communication" ? "💬 Общение" : "🗺️ Приключение"}
                              </Badge>
                            </div>
                            <h3 className="text-xl font-bold mb-2">{quest.quest_text}</h3>
                            <p className="text-gray-700">{quest.quest_description}</p>
                          </div>
                          <div className="ml-4 text-center">
                            <div className="w-16 h-16 bg-gradient-to-br from-yellow-400 to-orange-500 rounded-full flex items-center justify-center mb-2 shadow-lg">
                              <span className="text-white font-bold text-lg">+{quest.points_earned}</span>
                            </div>
                            <p className="text-xs text-gray-600">очков</p>
                          </div>
                        </div>

                        <Button
                          onClick={() => handleOpenCompletionDialog(quest)}
                          disabled={completeQuestMutation.isPending}
                          className="w-full bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600"
                        >
                          <Check className="w-4 h-4 mr-2" />
                          Отметить выполненным
                        </Button>
                      </CardContent>
                    </Card>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        </div>
      )}

      {/* Completed Quests */}
      {completedQuests.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-xl font-semibold text-gray-600">Выполненные квесты</h2>
          <div className="grid md:grid-cols-2 gap-4">
            {completedQuests.map((quest) => {
              const difficultyInfo = DIFFICULTY_CONFIG[quest.difficulty];
              const isUser1 = couple.user1_id === currentUser.id;
              const partnerFeelingsInfo = getPartnerFeelingsVisibility(quest);
              
              return (
                <Card key={quest.id} className="border-none shadow-md bg-green-50">
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-start gap-3">
                      <Check className="w-6 h-6 text-green-600 flex-shrink-0 mt-1" />
                      <div className="flex-1">
                        <h3 className="font-semibold mb-1">{quest.quest_text}</h3>
                        <Badge className={`${difficultyInfo.color} mb-2`}>
                          +{quest.points_earned} очков
                        </Badge>
                        <p className="text-sm text-gray-600">
                          Завершено {new Date(quest.completed_at).toLocaleDateString('ru-RU')}
                        </p>
                      </div>
                    </div>

                    {/* Photo Report */}
                    {quest.photo_report_url && (
                      <div>
                        <img
                          src={quest.photo_report_url}
                          alt="Quest completion"
                          className="w-full aspect-video object-cover rounded-lg"
                        />
                      </div>
                    )}

                    {/* Shared Feelings */}
                    {quest.shared_feelings && (
                      <div className="bg-purple-50 p-3 rounded-lg">
                        <p className="text-sm font-semibold text-purple-900 mb-1">💑 Общая заметка:</p>
                        <p className="text-sm text-purple-700">{quest.shared_feelings}</p>
                      </div>
                    )}

                    {/* Personal Feelings */}
                    {canShowPersonalFeelings(quest, true) && (
                      <div className="bg-blue-50 p-3 rounded-lg">
                        <p className="text-sm font-semibold text-blue-900 mb-1 flex items-center gap-2">
                          🔒 Ваша личная заметка:
                          <Badge variant="outline" className="text-xs">
                            {VISIBILITY_OPTIONS.find(o => o.value === (isUser1 ? quest.user1_feelings_visibility : quest.user2_feelings_visibility))?.label}
                          </Badge>
                        </p>
                        <p className="text-sm text-blue-700">
                          {isUser1 ? quest.user1_feelings : quest.user2_feelings}
                        </p>
                      </div>
                    )}

                    {/* Partner's Feelings (if revealed) */}
                    {canShowPersonalFeelings(quest, false) && (
                      <div className="bg-pink-50 p-3 rounded-lg">
                        <p className="text-sm font-semibold text-pink-900 mb-1">💝 Заметка партнера:</p>
                        <p className="text-sm text-pink-700">
                          {isUser1 ? quest.user2_feelings : quest.user1_feelings}
                        </p>
                      </div>
                    )}

                    {/* Partner's Feelings (locked) */}
                    {!canShowPersonalFeelings(quest, false) && partnerFeelingsInfo.option && (
                      <div className="bg-gray-100 p-3 rounded-lg border-2 border-dashed border-gray-300">
                        <p className="text-sm text-gray-600 flex items-center gap-2">
                          <Lock className="w-4 h-4" />
                          Заметка партнера будет доступна: {partnerFeelingsInfo.option.icon} {partnerFeelingsInfo.option.label}
                        </p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* Generate New Quests Button */}
      {quests.length > 0 && completedQuests.length === quests.length && (
        <Card className="border-none shadow-xl p-8 text-center bg-gradient-to-r from-green-50 to-emerald-50">
          <Trophy className="w-16 h-16 mx-auto mb-4 text-green-600" />
          <h2 className="text-2xl font-bold mb-2">Все квесты выполнены! 🎉</h2>
          <p className="text-gray-600 mb-4">
            Отличная работа! Получите новые квесты на следующую неделю
          </p>
          <Button
            onClick={handleGenerateQuests}
            disabled={generating}
            className="bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600"
          >
            {generating ? (
              <>
                <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                Генерация...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 mr-2" />
                Новые квесты
              </>
            )}
          </Button>
        </Card>
      )}

      {/* Completion Dialog */}
      <Dialog open={showCompletionDialog} onOpenChange={setShowCompletionDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl">📸 Фотоотчет о выполнении</DialogTitle>
          </DialogHeader>

          <div className="space-y-6">
            {/* Important Note */}
            <div className="bg-yellow-50 border-2 border-yellow-300 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-yellow-900 mb-1">
                    Важно! Фото-отчет обязателен
                  </p>
                  <p className="text-sm text-yellow-800">
                    Без фотографии выполнения задания очки не будут начислены
                  </p>
                </div>
              </div>
            </div>

            {/* Photo Upload */}
            <div className="space-y-2">
              <Label className="text-base font-semibold">
                Фото выполнения * <span className="text-red-500">(обязательно)</span>
              </Label>
              {completionData.photo_report_url ? (
                <div className="relative">
                  <img
                    src={completionData.photo_report_url}
                    alt="Quest completion"
                    className="w-full aspect-video object-cover rounded-lg"
                  />
                  <button
                    onClick={() => setCompletionData(prev => ({ ...prev, photo_report_url: "" }))}
                    className="absolute top-2 right-2 bg-red-500 text-white p-2 rounded-full hover:bg-red-600"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <label className="border-2 border-dashed border-purple-300 rounded-lg aspect-video flex flex-col items-center justify-center cursor-pointer hover:border-purple-500 transition-colors bg-purple-50">
                  <Camera className="w-12 h-12 mb-2 text-purple-400" />
                  <p className="text-purple-600 font-medium">Загрузить фото</p>
                  <p className="text-sm text-purple-500 mt-1">Покажите, как вы выполнили задание</p>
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

            {/* Personal Feelings */}
            <div className="space-y-2">
              <Label className="text-base font-semibold flex items-center gap-2">
                <Lock className="w-4 h-4 text-blue-600" />
                Ваша личная заметка
              </Label>
              <p className="text-sm text-gray-600 mb-2">
                Эта заметка сейчас видна только вам. Выберите, когда она станет доступна партнеру
              </p>
              <Textarea
                value={completionData.personal_feelings}
                onChange={(e) => setCompletionData(prev => ({ ...prev, personal_feelings: e.target.value }))}
                placeholder="Что вы чувствовали, выполняя это задание? Ваши мысли, эмоции, ожидания..."
                rows={4}
                className="resize-none"
              />
              
              <div className="mt-3">
                <Label className="text-sm mb-2">Когда показать партнеру:</Label>
                <Select
                  value={completionData.personal_visibility}
                  onValueChange={(value) => setCompletionData(prev => ({ ...prev, personal_visibility: value }))}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {VISIBILITY_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        <div className="flex items-center gap-2">
                          <span>{option.icon}</span>
                          <span>{option.label}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Shared Feelings */}
            <div className="space-y-2">
              <Label className="text-base font-semibold flex items-center gap-2">
                <Eye className="w-4 h-4 text-purple-600" />
                Общая заметка (видна обоим)
              </Label>
              <Textarea
                value={completionData.shared_feelings}
                onChange={(e) => setCompletionData(prev => ({ ...prev, shared_feelings: e.target.value }))}
                placeholder="Что вы хотите сказать друг другу о выполнении этого квеста?"
                rows={3}
                className="resize-none"
              />
            </div>

            {/* Action Buttons */}
            <div className="flex gap-3 pt-4 border-t">
              <Button
                onClick={() => setShowCompletionDialog(false)}
                variant="outline"
                className="flex-1"
                disabled={completeQuestMutation.isPending}
              >
                Отмена
              </Button>
              <Button
                onClick={() => completeQuestMutation.mutate()}
                disabled={!completionData.photo_report_url || completeQuestMutation.isPending || uploadingPhoto}
                className="flex-1 bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600"
              >
                {completeQuestMutation.isPending ? (
                  <>
                    <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                    Сохранение...
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4 mr-2" />
                    Завершить квест
                  </>
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}