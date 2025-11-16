import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Heart, Sparkles, Check, Gift, MessageCircle, Clock, Smile, Camera, X, AlertCircle, Lock, Eye } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const TASK_ICONS = {
  note: "📝",
  gesture: "🤗",
  gift: "🎁",
  time: "⏰",
  words: "💬"
};

export default function KindnessTracker() {
  const queryClient = useQueryClient();
  const [currentUser, setCurrentUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [couple, setCouple] = useState(null);
  const [reaction, setReaction] = useState("");
  
  // Completion dialog states
  const [showCompletionDialog, setShowCompletionDialog] = useState(false);
  const [selectedTask, setSelectedTask] = useState(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [completionData, setCompletionData] = useState({
    proof_photos: [],
    personal_note: ""
  });
  
  // Guess dialog states
  const [showGuessDialog, setShowGuessDialog] = useState(false);
  const [selectedSurprise, setSelectedSurprise] = useState(null);
  const [guesses, setGuesses] = useState(["", "", "", "", ""]);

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

  const { data: myTasks = [], isLoading } = useQuery({
    queryKey: ['kindnessTasks', userProfile?.user_id],
    queryFn: async () => {
      return await base44.entities.KindnessAction.filter({ 
        created_for_user: userProfile.user_id,
        completed: false
      });
    },
    enabled: !!userProfile?.user_id
  });

  const { data: completedTasks = [] } = useQuery({
    queryKey: ['completedKindness', couple?.id],
    queryFn: async () => {
      const tasks = await base44.entities.KindnessAction.filter({ 
        couple_id: couple.id,
        completed: true
      });
      return tasks.sort((a, b) => new Date(b.completed_at) - new Date(a.completed_at));
    },
    enabled: !!couple?.id
  });

  const { data: surprises = [] } = useQuery({
    queryKey: ['surprises', userProfile?.user_id, couple?.id],
    queryFn: async () => {
      if (!couple || !userProfile) return [];
      
      const partnerId = couple.user1_id === userProfile.user_id ? couple.user2_id : couple.user1_id;
      
      return await base44.entities.KindnessAction.filter({
        couple_id: couple.id,
        created_for_user: partnerId,
        completed: true,
        delivered: true
      });
    },
    enabled: !!couple?.id && !!userProfile?.user_id,
    refetchInterval: 10000
  });

  const generateTasksMutation = useMutation({
    mutationFn: async () => {
      if (!couple) return;

      const prompt = `You are a relationship coach helping couples strengthen their bond through small acts of kindness.

Generate 3 personalized kindness tasks for a person in a relationship. These should be:
- Simple, achievable actions
- Thoughtful and meaningful
- Surprise-worthy (partner won't see the task beforehand)
- Varied in type (notes, gestures, gifts, quality time, words)

Examples:
- "Leave a sweet note in their bag"
- "Bring them coffee without asking"
- "Write 3 things you love about them"
- "Plan a surprise 30-minute date at home"
- "Give them a genuine compliment"

For each task provide:
- task_text: Clear, actionable instruction (1 sentence)
- task_type: "note", "gesture", "gift", "time", or "words"

Make them warm, romantic, and achievable today.`;

      const response = await base44.integrations.Core.InvokeLLM({
        prompt,
        response_json_schema: {
          type: "object",
          properties: {
            tasks: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  task_text: { type: "string" },
                  task_type: { type: "string", enum: ["note", "gesture", "gift", "time", "words"] }
                }
              }
            }
          }
        }
      });

      for (const task of response.tasks) {
        await base44.entities.KindnessAction.create({
          couple_id: couple.id,
          created_for_user: userProfile.user_id,
          task_text: task.task_text,
          task_type: task.task_type
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['kindnessTasks']);
    }
  });

  const handlePhotoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploadingPhoto(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      setCompletionData(prev => ({
        ...prev,
        proof_photos: [...prev.proof_photos, file_url]
      }));
    } catch (error) {
      console.error("Error uploading photo:", error);
      alert("Ошибка при загрузке фото. Попробуйте снова.");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const removePhoto = (index) => {
    setCompletionData(prev => ({
      ...prev,
      proof_photos: prev.proof_photos.filter((_, i) => i !== index)
    }));
  };

  const completeTaskMutation = useMutation({
    mutationFn: async () => {
      const task = selectedTask;
      
      await base44.entities.KindnessAction.update(task.id, {
        completed: true,
        completed_at: new Date().toISOString(),
        completed_by_user_id: currentUser.id,
        delivered: true,
        proof_photos: completionData.proof_photos,
        personal_note: completionData.personal_note
      });

      await base44.entities.LovePassportEntry.create({
        couple_id: couple.id,
        title: "Акт доброты",
        description: task.task_text,
        entry_date: new Date().toISOString().split('T')[0],
        type: "special",
        photos: completionData.proof_photos,
        stamps: ["Act of Kindness"]
      });

      const newPoints = (couple.love_points || 0) + 25;
      await base44.entities.Couple.update(couple.id, {
        love_points: newPoints
      });

      const recentTasks = completedTasks.filter(t => {
        const daysDiff = Math.floor((new Date() - new Date(t.completed_at)) / (1000 * 60 * 60 * 24));
        return daysDiff <= 7;
      });

      if (recentTasks.length + 1 === 7) {
        await base44.entities.LoveTrophy.create({
          couple_id: couple.id,
          code: "kindness_streak",
          title: "Kindness Streak",
          description: "7 добрых дел подряд",
          icon: "💖",
          rarity: "rare",
          awarded_at: new Date().toISOString(),
          points_earned: 200
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['kindnessTasks']);
      queryClient.invalidateQueries(['completedKindness']);
      queryClient.invalidateQueries(['surprises']);
      queryClient.invalidateQueries(['couple']);
      queryClient.invalidateQueries(['loveTrophies']);
      setShowCompletionDialog(false);
      setSelectedTask(null);
      setCompletionData({
        proof_photos: [],
        personal_note: ""
      });
    }
  });

  const submitGuessesMutation = useMutation({
    mutationFn: async () => {
      const surprise = selectedSurprise;
      const isUser1 = couple.user1_id === currentUser.id;
      
      const updateData = {
        task_revealed: false
      };
      
      if (isUser1) {
        updateData.user1_guess_actions = guesses.filter(g => g.trim() !== "");
        updateData.guess_submitted_by_user1 = true;
      } else {
        updateData.user2_guess_actions = guesses.filter(g => g.trim() !== "");
        updateData.guess_submitted_by_user2 = true;
      }
      
      await base44.entities.KindnessAction.update(surprise.id, updateData);
      
      // Check if both users completed 5 tasks and submitted guesses
      const allCompletedTasks = await base44.entities.KindnessAction.filter({
        couple_id: couple.id,
        completed: true
      });
      
      const user1CompletedCount = allCompletedTasks.filter(t => 
        t.completed_by_user_id === couple.user1_id
      ).length;
      
      const user2CompletedCount = allCompletedTasks.filter(t => 
        t.completed_by_user_id === couple.user2_id
      ).length;
      
      const user1GuessedCount = allCompletedTasks.filter(t => 
        t.guess_submitted_by_user1 && t.completed_by_user_id === couple.user2_id
      ).length;
      
      const user2GuessedCount = allCompletedTasks.filter(t => 
        t.guess_submitted_by_user2 && t.completed_by_user_id === couple.user1_id
      ).length;
      
      // If both completed 5 tasks and both submitted guesses for all tasks, reveal
      if (user1CompletedCount >= 5 && user2CompletedCount >= 5 && 
          user1GuessedCount >= 5 && user2GuessedCount >= 5) {
        
        for (const task of allCompletedTasks) {
          if (!task.task_revealed) {
            await base44.entities.KindnessAction.update(task.id, {
              task_revealed: true
            });
          }
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['surprises']);
      queryClient.invalidateQueries(['completedKindness']);
      setShowGuessDialog(false);
      setSelectedSurprise(null);
      setGuesses(["", "", "", "", ""]);
    }
  });

  const addReactionMutation = useMutation({
    mutationFn: async ({ taskId, reaction }) => {
      await base44.entities.KindnessAction.update(taskId, {
        partner_reaction: reaction
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['surprises']);
      setReaction("");
    }
  });

  const handleOpenCompletionDialog = (task) => {
    setSelectedTask(task);
    setShowCompletionDialog(true);
    setCompletionData({
      proof_photos: [],
      personal_note: ""
    });
  };

  const handleOpenGuessDialog = (surprise) => {
    setSelectedSurprise(surprise);
    const isUser1 = couple.user1_id === currentUser.id;
    const existingGuesses = isUser1 ? surprise.user1_guess_actions : surprise.user2_guess_actions;
    setGuesses(existingGuesses && existingGuesses.length > 0 ? 
      [...existingGuesses, ...Array(5 - existingGuesses.length).fill("")] : 
      ["", "", "", "", ""]);
    setShowGuessDialog(true);
  };

  const canShowTaskText = (surprise) => {
    if (!surprise || !couple) return false;
    return surprise.task_revealed === true;
  };

  const hasSubmittedGuesses = (surprise) => {
    if (!surprise || !couple) return false;
    const isUser1 = couple.user1_id === currentUser.id;
    return isUser1 ? surprise.guess_submitted_by_user1 : surprise.guess_submitted_by_user2;
  };

  if (isLoading || !couple) {
    return (
      <div className="flex items-center justify-center min-h-[70vh]">
        <div className="animate-pulse text-pink-600">
          <Heart className="w-16 h-16 animate-bounce" />
        </div>
      </div>
    );
  }

  const myCompletedCount = completedTasks.filter(t => t.completed_by_user_id === currentUser.id).length;
  const partnerCompletedCount = completedTasks.filter(t => t.completed_by_user_id !== currentUser.id).length;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="text-center space-y-2">
        <h1 className="text-4xl font-bold flex items-center justify-center gap-3">
          <Heart className="w-10 h-10 text-pink-500 fill-pink-500" />
          Трекер Доброты
        </h1>
        <p className="text-gray-600 text-lg">
          Маленькие сюрпризы для большой любви
        </p>
      </div>

      {/* Progress Card */}
      <Card className="border-none shadow-xl bg-gradient-to-r from-pink-50 to-purple-50">
        <CardContent className="p-6">
          <div className="grid grid-cols-2 gap-4 mb-4">
            <div className="text-center">
              <p className="text-3xl font-bold text-pink-600">{myCompletedCount}</p>
              <p className="text-sm text-gray-600">Вы выполнили</p>
            </div>
            <div className="text-center">
              <p className="text-3xl font-bold text-purple-600">{partnerCompletedCount}</p>
              <p className="text-sm text-gray-600">Партнер выполнил</p>
            </div>
          </div>
          <div className="bg-blue-50 rounded-lg p-3 text-center">
            <p className="text-sm text-blue-800">
              💡 После 5 выполненных заданий с обеих сторон и внесения догадок - задания раскроются!
            </p>
          </div>
        </CardContent>
      </Card>

      {/* New Surprises Alert */}
      {surprises.length > 0 && surprises.some(s => !hasSubmittedGuesses(s)) && (
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-gradient-to-r from-pink-500 to-purple-500 text-white rounded-2xl p-6 shadow-2xl"
        >
          <div className="flex items-center gap-4">
            <Gift className="w-12 h-12" />
            <div className="flex-1">
              <h3 className="text-2xl font-bold mb-2">💌 Сюрприз для вас!</h3>
              <p className="text-pink-100">
                Ваш партнер сделал сегодня что-то тёплое для вас. Угадайте что!
              </p>
            </div>
          </div>
        </motion.div>
      )}

      {/* My Tasks */}
      {myTasks.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold">Ваши задания</h2>
            <Badge className="bg-orange-100 text-orange-700">
              Только вы видите это
            </Badge>
          </div>
          
          <div className="space-y-4">
            <AnimatePresence>
              {myTasks.map((task, index) => (
                <motion.div
                  key={task.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  transition={{ delay: index * 0.1 }}
                >
                  <Card className="border-none shadow-lg hover:shadow-xl transition-all">
                    <CardContent className="p-6">
                      <div className="flex items-start gap-4">
                        <div className="text-4xl">{TASK_ICONS[task.task_type]}</div>
                        <div className="flex-1">
                          <h3 className="text-lg font-semibold mb-2">{task.task_text}</h3>
                          <Badge variant="secondary" className="capitalize">
                            {task.task_type === "note" ? "Записка" :
                             task.task_type === "gesture" ? "Жест" :
                             task.task_type === "gift" ? "Подарок" :
                             task.task_type === "time" ? "Время" : "Слова"}
                          </Badge>
                        </div>
                        <Button
                          onClick={() => handleOpenCompletionDialog(task)}
                          disabled={completeTaskMutation.isPending}
                          className="bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600"
                        >
                          <Check className="w-4 h-4 mr-2" />
                          Сделано
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>
      )}

      {/* Generate New Tasks */}
      {myTasks.length === 0 && (
        <Card className="border-none shadow-xl p-12 text-center">
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
          >
            <div className="w-24 h-24 mx-auto mb-6 bg-gradient-to-br from-pink-400 to-purple-400 rounded-full flex items-center justify-center">
              <Sparkles className="w-12 h-12 text-white" />
            </div>
            <h2 className="text-3xl font-bold mb-3">Время для доброты</h2>
            <p className="text-gray-600 max-w-md mx-auto mb-6">
              Получите персональные задания, чтобы удивить и порадовать вашего партнера
            </p>
            <Button
              onClick={() => generateTasksMutation.mutate()}
              disabled={generateTasksMutation.isPending}
              size="lg"
              className="bg-gradient-to-r from-pink-500 to-purple-500 hover:from-pink-600 hover:to-purple-600"
            >
              {generateTasksMutation.isPending ? (
                "Создаём задания..."
              ) : (
                <>
                  <Heart className="w-5 h-5 mr-2" />
                  Получить задания
                </>
              )}
            </Button>
          </motion.div>
        </Card>
      )}

      {/* Surprises For Me */}
      {surprises.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-xl font-semibold">Сюрпризы для вас 💝</h2>
          <div className="space-y-4">
            {surprises.map((surprise, index) => {
              const hasGuesses = hasSubmittedGuesses(surprise);
              const isRevealed = canShowTaskText(surprise);
              
              return (
                <Card key={surprise.id} className="border-2 border-pink-200 bg-pink-50">
                  <CardContent className="p-6 space-y-4">
                    {/* Photos */}
                    {surprise.proof_photos && surprise.proof_photos.length > 0 && (
                      <div className="grid grid-cols-3 gap-2">
                        {surprise.proof_photos.map((photo, idx) => (
                          <img
                            key={idx}
                            src={photo}
                            alt={`Proof ${idx + 1}`}
                            className="w-full aspect-square object-cover rounded-lg"
                          />
                        ))}
                      </div>
                    )}

                    <div className="flex items-start gap-4">
                      <div className="text-4xl">{TASK_ICONS[surprise.task_type]}</div>
                      <div className="flex-1">
                        {isRevealed ? (
                          <div className="bg-green-50 border-2 border-green-300 rounded-lg p-4 mb-3">
                            <div className="flex items-center gap-2 mb-2">
                              <Eye className="w-5 h-5 text-green-600" />
                              <p className="font-semibold text-green-900">Задание раскрыто!</p>
                            </div>
                            <p className="text-gray-800 font-medium">{surprise.task_text}</p>
                            {surprise.personal_note && (
                              <p className="text-sm text-gray-600 italic mt-2">
                                "{surprise.personal_note}"
                              </p>
                            )}
                          </div>
                        ) : (
                          <div className="bg-gray-100 border-2 border-dashed border-gray-300 rounded-lg p-4 mb-3">
                            <div className="flex items-center gap-2">
                              <Lock className="w-5 h-5 text-gray-500" />
                              <p className="text-gray-600">Задание будет раскрыто после выполнения условий</p>
                            </div>
                          </div>
                        )}
                        
                        <p className="text-sm text-gray-500 mb-3">
                          <Clock className="w-3 h-3 inline mr-1" />
                          {new Date(surprise.completed_at).toLocaleDateString('ru-RU')}
                        </p>
                        
                        {!hasGuesses ? (
                          <div className="space-y-2">
                            <p className="text-sm font-semibold text-gray-700 mb-2">
                              🤔 Как вы думаете, что сделал ваш партнер?
                            </p>
                            <Button
                              size="sm"
                              onClick={() => handleOpenGuessDialog(surprise)}
                              className="bg-purple-500 hover:bg-purple-600"
                            >
                              <Sparkles className="w-4 h-4 mr-2" />
                              Внести догадки
                            </Button>
                          </div>
                        ) : (
                          <div className="bg-purple-50 rounded-lg p-3 mb-3">
                            <p className="text-sm font-semibold text-purple-900 mb-2">Ваши догадки:</p>
                            <ul className="text-sm text-purple-700 space-y-1">
                              {(couple.user1_id === currentUser.id ? 
                                surprise.user1_guess_actions : 
                                surprise.user2_guess_actions)?.map((guess, idx) => (
                                <li key={idx}>• {guess}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                        
                        {hasGuesses && !surprise.partner_reaction && (
                          <div className="space-y-2">
                            <Textarea
                              value={reaction}
                              onChange={(e) => setReaction(e.target.value)}
                              placeholder="Напишите, что вы почувствовали..."
                              rows={2}
                            />
                            <Button
                              size="sm"
                              onClick={() => {
                                if (reaction) {
                                  addReactionMutation.mutate({ taskId: surprise.id, reaction });
                                }
                              }}
                              disabled={!reaction}
                              className="bg-pink-500 hover:bg-pink-600"
                            >
                              <Smile className="w-4 h-4 mr-2" />
                              Отправить реакцию
                            </Button>
                          </div>
                        )}
                        
                        {surprise.partner_reaction && (
                          <div className="bg-white rounded-lg p-3 border border-pink-200">
                            <p className="text-sm text-gray-600 italic">"{surprise.partner_reaction}"</p>
                          </div>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* History */}
      {completedTasks.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-xl font-semibold text-gray-600">История доброты</h2>
          <div className="grid md:grid-cols-2 gap-4">
            {completedTasks.slice(0, 6).map((task) => (
              <Card key={task.id} className="border-none shadow-md bg-green-50">
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <div className="text-2xl">{TASK_ICONS[task.task_type]}</div>
                    <div className="flex-1">
                      {task.task_revealed ? (
                        <p className="text-sm text-gray-700 mb-1">{task.task_text}</p>
                      ) : (
                        <p className="text-sm text-gray-500 italic mb-1">Задание скрыто</p>
                      )}
                      <p className="text-xs text-gray-500">
                        {new Date(task.completed_at).toLocaleDateString('ru-RU')}
                      </p>
                    </div>
                    <Check className="w-5 h-5 text-green-600" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Info Card */}
      <Card className="border-none shadow-lg bg-gradient-to-br from-blue-50 to-purple-50">
        <CardContent className="p-6">
          <h3 className="font-semibold text-blue-900 mb-3">Как это работает? 💡</h3>
          <ul className="space-y-2 text-sm text-blue-700">
            <li className="flex items-start gap-2">
              <span className="font-bold">1.</span>
              <span>Вы получаете персональные задания (только вы их видите)</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="font-bold">2.</span>
              <span>Выполняете доброе дело и загружаете фото-отчет (обязательно!)</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="font-bold">3.</span>
              <span>Партнер получает уведомление и вносит 5 догадок о том, что вы сделали</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="font-bold">4.</span>
              <span>После 5 выполненных заданий с обеих сторон и догадок - настоящие задания раскрываются!</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="font-bold">5.</span>
              <span>Действие сохраняется в Love Passport как память</span>
            </li>
          </ul>
        </CardContent>
      </Card>

      {/* Completion Dialog */}
      <Dialog open={showCompletionDialog} onOpenChange={setShowCompletionDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl">📸 Фотоотчет о выполнении</DialogTitle>
          </DialogHeader>

          <div className="space-y-6">
            <div className="bg-yellow-50 border-2 border-yellow-300 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-yellow-900 mb-1">
                    Важно! Фото-отчет обязателен
                  </p>
                  <p className="text-sm text-yellow-800">
                    Загрузите минимум 1 фото (можно несколько). Без фото очки не будут начислены
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-base font-semibold">
                Фотографии * <span className="text-red-500">(минимум 1)</span>
              </Label>
              <div className="grid grid-cols-3 gap-3">
                {completionData.proof_photos.map((photo, index) => (
                  <div key={index} className="relative">
                    <img
                      src={photo}
                      alt={`Photo ${index + 1}`}
                      className="w-full aspect-square object-cover rounded-lg"
                    />
                    <button
                      onClick={() => removePhoto(index)}
                      className="absolute top-1 right-1 bg-red-500 text-white p-1 rounded-full hover:bg-red-600"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
                <label className="border-2 border-dashed border-purple-300 rounded-lg aspect-square flex flex-col items-center justify-center cursor-pointer hover:border-purple-500 transition-colors bg-purple-50">
                  <Camera className="w-8 h-8 mb-1 text-purple-400" />
                  <p className="text-xs text-purple-600 text-center">Добавить фото</p>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                    disabled={uploadingPhoto}
                  />
                </label>
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-base font-semibold">Личная заметка (опционально)</Label>
              <Textarea
                value={completionData.personal_note}
                onChange={(e) => setCompletionData(prev => ({ ...prev, personal_note: e.target.value }))}
                placeholder="Как вы чувствовали себя, выполняя это задание?"
                rows={3}
              />
            </div>

            <div className="flex gap-3 pt-4 border-t">
              <Button
                onClick={() => setShowCompletionDialog(false)}
                variant="outline"
                className="flex-1"
                disabled={completeTaskMutation.isPending}
              >
                Отмена
              </Button>
              <Button
                onClick={() => completeTaskMutation.mutate()}
                disabled={completionData.proof_photos.length === 0 || completeTaskMutation.isPending || uploadingPhoto}
                className="flex-1 bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600"
              >
                {completeTaskMutation.isPending ? (
                  "Сохранение..."
                ) : (
                  <>
                    <Check className="w-4 h-4 mr-2" />
                    Завершить
                  </>
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Guess Dialog */}
      <Dialog open={showGuessDialog} onOpenChange={setShowGuessDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl">🤔 Угадайте, что сделал партнер</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="bg-purple-50 border-2 border-purple-300 rounded-lg p-4">
              <p className="text-sm text-purple-900">
                Напишите 5 вариантов того, что, по вашему мнению, сделал партнер для вас. 
                Не важно, если угадаете неправильно - это поможет нашей нейросети создавать лучшие задания!
              </p>
            </div>

            {guesses.map((guess, index) => (
              <div key={index} className="space-y-2">
                <Label>Вариант {index + 1}</Label>
                <Input
                  value={guess}
                  onChange={(e) => {
                    const newGuesses = [...guesses];
                    newGuesses[index] = e.target.value;
                    setGuesses(newGuesses);
                  }}
                  placeholder={`Я думаю, партнер...`}
                />
              </div>
            ))}

            <div className="flex gap-3 pt-4 border-t">
              <Button
                onClick={() => setShowGuessDialog(false)}
                variant="outline"
                className="flex-1"
                disabled={submitGuessesMutation.isPending}
              >
                Отмена
              </Button>
              <Button
                onClick={() => submitGuessesMutation.mutate()}
                disabled={guesses.filter(g => g.trim() !== "").length < 3 || submitGuessesMutation.isPending}
                className="flex-1 bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600"
              >
                {submitGuessesMutation.isPending ? (
                  "Отправка..."
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 mr-2" />
                    Отправить догадки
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