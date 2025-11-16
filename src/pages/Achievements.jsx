
import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Award, Trophy, Heart, Crown, Star, TrendingUp, Zap, Target } from "lucide-react";
import { motion } from "framer-motion";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { differenceInDays } from "date-fns";
import { Progress } from "@/components/ui/progress";

const ACHIEVEMENT_ICONS = {
  "1_week": "🎉",
  "1_month": "💕",
  "100_days": "💯",
  "6_months": "🎊",
  "1_year": "🎂",
  "2_years": "💝",
  "3_years": "👑",
  "moved_together": "🏠",
  "engaged": "💍",
  "married": "💒",
  "first_trip": "✈️",
  "first_goal": "🎯",
  "goals_master": "🏆",
  "event_planner": "📅",
  "social_butterfly": "🦋",
  "streak_7": "🔥",
  "streak_30": "⚡",
  "level_5": "⭐",
  "level_10": "🌟",
  "custom": "⭐"
};

const ACHIEVEMENT_TITLES = {
  "1_week": "Неделя вместе",
  "1_month": "Месяц любви",
  "100_days": "100 дней счастья",
  "6_months": "Полгода вместе",
  "1_year": "Год отношений",
  "2_years": "Два года любви",
  "3_years": "Три года вместе",
  "moved_together": "Переехали вместе",
  "engaged": "Помолвка",
  "married": "Свадьба",
  "first_trip": "Первое путешествие",
  "first_goal": "Первая цель",
  "goals_master": "Мастер целей",
  "event_planner": "Организатор событий",
  "social_butterfly": "Социальная бабочка",
  "streak_7": "Неделя активности",
  "streak_30": "Месяц активности",
  "level_5": "Уровень 5",
  "level_10": "Уровень 10"
};

const ACHIEVEMENT_POINTS = {
  "1_week": 50,
  "1_month": 100,
  "100_days": 250,
  "6_months": 500,
  "1_year": 1000,
  "2_years": 2000,
  "3_years": 3000,
  "moved_together": 500,
  "engaged": 1000,
  "married": 2000,
  "first_trip": 300,
  "first_goal": 100,
  "goals_master": 500,
  "event_planner": 300,
  "social_butterfly": 200,
  "streak_7": 100,
  "streak_30": 500,
  "level_5": 1000,
  "level_10": 2500
};

export default function Achievements() {
  const [userProfile, setUserProfile] = useState(null);
  const [couple, setCouple] = useState(null);

  useEffect(() => {
    loadUserData();
  }, []);

  const loadUserData = async () => {
    try {
      const user = await base44.auth.me();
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

  const { data: myAchievements = [] } = useQuery({
    queryKey: ['achievements', couple?.id],
    queryFn: async () => {
      if (!couple?.id) return [];
      return await base44.entities.Achievement.filter({ couple_id: couple.id });
    },
    enabled: !!couple?.id
  });

  const { data: topCouples = [] } = useQuery({
    queryKey: ['topCouples'],
    queryFn: async () => {
      const allCouples = await base44.entities.Couple.filter({ 
        status: "active",
        visible_in_search: true 
      });
      
      const couplesWithStats = await Promise.all(
        allCouples.map(async (c) => {
          const achievements = await base44.entities.Achievement.filter({ couple_id: c.id });
          const daysTogeter = c.relationship_start 
            ? differenceInDays(new Date(), new Date(c.relationship_start))
            : 0;
          
          return {
            ...c,
            achievementCount: achievements.length,
            daysTogeter,
            totalPoints: c.love_points || 0
          };
        })
      );
      
      return couplesWithStats;
    }
  });

  const getDaysTogeter = () => {
    if (!couple?.relationship_start) return 0;
    return differenceInDays(new Date(), new Date(couple.relationship_start));
  };

  const getLevel = () => {
    if (!couple?.love_points) return 1;
    return Math.floor(couple.love_points / 1000) + 1;
  };

  const calculateRankByPoints = () => {
    if (!couple) return 0;
    const sortedByPoints = [...topCouples].sort((a, b) => b.totalPoints - a.totalPoints);
    const rank = sortedByPoints.findIndex(c => c.id === couple.id);
    return rank === -1 ? topCouples.length + 1 : rank + 1;
  };

  const calculateRankByDays = () => {
    if (!couple) return 0;
    const sortedByDays = [...topCouples].sort((a, b) => b.daysTogeter - a.daysTogeter);
    const rank = sortedByDays.findIndex(c => c.id === couple.id);
    return rank === -1 ? topCouples.length + 1 : rank + 1;
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Достижения</h1>
          <p className="text-gray-600 mt-1">
            {myAchievements.length} достижений разблокировано
          </p>
        </div>
      </div>

      <Tabs defaultValue="my">
        <TabsList className="grid w-full grid-cols-3 max-w-lg">
          <TabsTrigger value="my">Мои</TabsTrigger>
          <TabsTrigger value="progress">Прогресс</TabsTrigger>
          <TabsTrigger value="leaderboard">Рейтинг</TabsTrigger>
        </TabsList>

        {/* My Achievements */}
        <TabsContent value="my" className="space-y-6">
          {couple && (
            <>
              {/* Stats Card */}
              <Card className="border-none shadow-xl overflow-hidden">
                <div className="h-32 bg-gradient-to-r from-yellow-400 via-orange-400 to-red-400 relative">
                  <div className="absolute inset-0 bg-black/10" />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <Trophy className="w-16 h-16 text-white drop-shadow-lg" />
                  </div>
                </div>
                <CardContent className="p-6">
                  <div className="grid grid-cols-4 gap-4 text-center">
                    <div>
                      <p className="text-3xl font-bold text-gray-900">{getDaysTogeter()}</p>
                      <p className="text-sm text-gray-600">Дней вместе</p>
                    </div>
                    <div>
                      <p className="text-3xl font-bold text-gray-900">{couple.love_points || 0}</p>
                      <p className="text-sm text-gray-600">Очков любви</p>
                    </div>
                    <div>
                      <p className="text-3xl font-bold text-gray-900">{myAchievements.length}</p>
                      <p className="text-sm text-gray-600">Достижений</p>
                    </div>
                    <div>
                      <p className="text-3xl font-bold text-gray-900">#{calculateRankByPoints()}</p>
                      <p className="text-sm text-gray-600">Место</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Achievements Grid */}
              {myAchievements.length > 0 ? (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {myAchievements.map((achievement, index) => (
                    <motion.div
                      key={achievement.id}
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: index * 0.05 }}
                    >
                      <Card className="border-none shadow-lg hover:shadow-xl transition-all cursor-pointer hover:scale-105 bg-gradient-to-br from-yellow-50 to-orange-50 relative">
                        <CardContent className="p-6 text-center">
                          {achievement.points_earned > 0 && (
                            <Badge className="absolute top-2 right-2 bg-yellow-500 text-white">
                              +{achievement.points_earned}
                            </Badge>
                          )}
                          <div className="text-5xl mb-3">
                            {achievement.icon || ACHIEVEMENT_ICONS[achievement.type] || "🏆"}
                          </div>
                          <h3 className="font-semibold mb-1">
                            {achievement.title || ACHIEVEMENT_TITLES[achievement.type]}
                          </h3>
                          {achievement.description && (
                            <p className="text-xs text-gray-600 mt-2">{achievement.description}</p>
                          )}
                          {achievement.achieved_at && (
                            <p className="text-xs text-gray-500 mt-2">
                              {new Date(achievement.achieved_at).toLocaleDateString('ru-RU')}
                            </p>
                          )}
                        </CardContent>
                      </Card>
                    </motion.div>
                  ))}
                </div>
              ) : (
                <Card className="border-none shadow-xl p-12 text-center">
                  <Award className="w-16 h-16 mx-auto mb-4 text-gray-400" />
                  <h2 className="text-2xl font-bold mb-2">Пока нет достижений</h2>
                  <p className="text-gray-600">
                    Продолжайте быть вместе и достижения появятся автоматически!
                  </p>
                </Card>
              )}

              {/* Available Achievements Preview */}
              <Card className="border-none shadow-xl">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Star className="w-5 h-5 text-yellow-500" />
                    Доступные достижения
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {Object.entries(ACHIEVEMENT_TITLES).map(([type, title]) => {
                      const hasAchievement = myAchievements.some(a => a.type === type);
                      const points = ACHIEVEMENT_POINTS[type] || 0;
                      
                      return (
                        <div
                          key={type}
                          className={`text-center p-4 rounded-xl relative ${
                            hasAchievement 
                              ? "bg-gradient-to-br from-yellow-50 to-orange-50" 
                              : "bg-gray-50 opacity-50"
                          }`}
                        >
                          {points > 0 && (
                            <Badge variant="secondary" className="absolute top-2 right-2 text-xs bg-yellow-100 text-yellow-700">
                              {points}
                            </Badge>
                          )}
                          <div className={`text-4xl mb-2 ${!hasAchievement && "grayscale"}`}>
                            {ACHIEVEMENT_ICONS[type]}
                          </div>
                          <p className="font-semibold text-sm">{title}</p>
                          {hasAchievement && (
                            <Badge variant="secondary" className="bg-green-100 text-green-700 mt-2">
                              ✓ Получено
                            </Badge>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            </>
          )}

          {!couple && (
            <Card className="border-none shadow-xl p-12 text-center">
              <Heart className="w-16 h-16 mx-auto mb-4 text-pink-500" />
              <h2 className="text-2xl font-bold mb-2">Только для пар</h2>
              <p className="text-gray-600">
                Достижения доступны только парам
              </p>
            </Card>
          )}
        </TabsContent>

        {/* Progress Tracker */}
        <TabsContent value="progress" className="space-y-6">
          {couple && (
            <>
              {/* Level Progress */}
              <Card className="border-none shadow-xl overflow-hidden">
                <div className="bg-gradient-to-r from-purple-500 via-pink-500 to-orange-500 p-6 text-white">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h2 className="text-3xl font-bold drop-shadow">Уровень {getLevel()}</h2>
                      <p className="text-white/90 drop-shadow">Ваш прогресс в путешествии</p>
                    </div>
                    <Trophy className="w-16 h-16 drop-shadow-lg" />
                  </div>
                  
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span>Прогресс до уровня {getLevel() + 1}</span>
                      <span>{couple.love_points % 1000 || 0} / 1000</span>
                    </div>
                    <div className="h-4 bg-white/30 rounded-full overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${((couple.love_points % 1000) / 1000) * 100}%` }}
                        className="h-full bg-white rounded-full"
                      />
                    </div>
                  </div>
                </div>
              </Card>

              {/* Category Progress */}
              <div className="grid md:grid-cols-2 gap-4">
                <Card className="border-none shadow-lg">
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Target className="w-5 h-5 text-blue-500" />
                      Достижения отношений
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {["1_week", "1_month", "100_days", "6_months", "1_year"].map((type) => {
                        const hasAchievement = myAchievements.some(a => a.type === type);
                        return (
                          <div key={type} className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <div className={`text-2xl ${!hasAchievement && "grayscale opacity-50"}`}>
                                {ACHIEVEMENT_ICONS[type]}
                              </div>
                              <span className={`text-sm ${!hasAchievement && "text-gray-400"}`}>
                                {ACHIEVEMENT_TITLES[type]}
                              </span>
                            </div>
                            {hasAchievement ? (
                              <Badge className="bg-green-100 text-green-700">✓</Badge>
                            ) : (
                              <Badge variant="outline" className="text-gray-400">🔒</Badge>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-none shadow-lg">
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Zap className="w-5 h-5 text-orange-500" />
                      Активности
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {["first_goal", "goals_master", "event_planner", "streak_7", "streak_30"].map((type) => {
                        const hasAchievement = myAchievements.some(a => a.type === type);
                        return (
                          <div key={type} className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <div className={`text-2xl ${!hasAchievement && "grayscale opacity-50"}`}>
                                {ACHIEVEMENT_ICONS[type]}
                              </div>
                              <span className={`text-sm ${!hasAchievement && "text-gray-400"}`}>
                                {ACHIEVEMENT_TITLES[type]}
                              </span>
                            </div>
                            {hasAchievement ? (
                              <Badge className="bg-green-100 text-green-700">✓</Badge>
                            ) : (
                              <Badge variant="outline" className="text-gray-400">🔒</Badge>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Streak Card */}
              <Card className="border-none shadow-xl bg-gradient-to-br from-orange-50 to-red-50">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="w-16 h-16 bg-gradient-to-br from-orange-400 to-red-500 rounded-full flex items-center justify-center">
                        <Zap className="w-8 h-8 text-white" />
                      </div>
                      <div>
                        <h3 className="text-2xl font-bold text-gray-900">{couple.streak_days || 0} дней</h3>
                        <p className="text-gray-600">Серия активности</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-4xl">🔥</p>
                      <p className="text-sm text-gray-600 mt-1">Продолжайте!</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>

        {/* Leaderboard */}
        <TabsContent value="leaderboard" className="space-y-6">
          <Tabs defaultValue="points">
            <TabsList className="grid w-full grid-cols-3 max-w-md">
              <TabsTrigger value="points">По очкам</TabsTrigger>
              <TabsTrigger value="days">По дням</TabsTrigger>
              <TabsTrigger value="achievements">По достижениям</TabsTrigger>
            </TabsList>

            {/* By Points */}
            <TabsContent value="points">
              <Card className="border-none shadow-xl">
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-gradient-to-r from-yellow-400 to-orange-500 rounded-full flex items-center justify-center">
                      <Trophy className="w-7 h-7 text-white" />
                    </div>
                    <div>
                      <CardTitle className="text-2xl">Рейтинг по очкам любви</CardTitle>
                      <p className="text-sm text-gray-600">Самые активные пары</p>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {[...topCouples].sort((a, b) => b.totalPoints - a.totalPoints).slice(0, 20).map((topCouple, index) => {
                    const isCurrentCouple = topCouple.id === couple?.id;
                    const rankColors = [
                      "from-yellow-400 to-yellow-600",
                      "from-gray-300 to-gray-500",
                      "from-orange-400 to-orange-600"
                    ];
                    
                    return (
                      <motion.div
                        key={topCouple.id}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: index * 0.03 }}
                      >
                        <Card className={`border-none shadow-md hover:shadow-lg transition-shadow ${
                          isCurrentCouple ? "ring-2 ring-pink-500 bg-pink-50" : ""
                        }`}>
                          <CardContent className="p-4">
                            <div className="flex items-center gap-4">
                              {/* Rank */}
                              <div className={`flex-shrink-0 w-12 h-12 rounded-full flex items-center justify-center font-bold text-white ${
                                index < 3 
                                  ? `bg-gradient-to-br ${rankColors[index]} shadow-lg` 
                                  : "bg-gray-200 text-gray-600"
                              }`}>
                                {index < 3 ? (
                                  <Crown className="w-6 h-6" />
                                ) : (
                                  <span className="text-lg">#{index + 1}</span>
                                )}
                              </div>

                              {/* Couple Photo */}
                              {topCouple.couple_photo ? (
                                <img
                                  src={topCouple.couple_photo}
                                  alt={topCouple.couple_name}
                                  className="w-16 h-16 rounded-full object-cover border-2 border-white shadow"
                                />
                              ) : (
                                <div className="w-16 h-16 rounded-full bg-gradient-to-br from-pink-200 to-purple-200 flex items-center justify-center shadow">
                                  <Heart className="w-8 h-8 text-pink-500 fill-pink-500" />
                                </div>
                              )}

                              {/* Info */}
                              <div className="flex-1 min-w-0">
                                <h3 className="font-semibold text-lg truncate flex items-center gap-2">
                                  {topCouple.couple_name}
                                  {isCurrentCouple && (
                                    <Badge className="bg-pink-500">Вы</Badge>
                                  )}
                                </h3>
                                <div className="flex items-center gap-3 text-sm text-gray-600">
                                  <span className="flex items-center gap-1">
                                    <Trophy className="w-4 h-4 text-yellow-600" />
                                    {topCouple.totalPoints} очков
                                  </span>
                                  <span>•</span>
                                  <span>Уровень {Math.floor(topCouple.totalPoints / 1000) + 1}</span>
                                </div>
                              </div>

                              {/* Badge */}
                              {index < 3 && (
                                <Badge variant="secondary" className={`bg-gradient-to-r ${rankColors[index]} text-white border-none`}>
                                  TOP {index + 1}
                                </Badge>
                              )}
                            </div>
                          </CardContent>
                        </Card>
                      </motion.div>
                    );
                  })}

                  {topCouples.length === 0 && (
                    <div className="text-center py-12">
                      <TrendingUp className="w-16 h-16 mx-auto mb-4 text-gray-400" />
                      <p className="text-gray-500">Рейтинг пока пуст</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* By Days - keep existing leaderboard code */}
            <TabsContent value="days">
              <Card className="border-none shadow-xl">
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-gradient-to-r from-yellow-400 to-orange-500 rounded-full flex items-center justify-center">
                      <Trophy className="w-7 h-7 text-white" />
                    </div>
                    <div>
                      <CardTitle className="text-2xl">Рейтинг по дням вместе</CardTitle>
                      <p className="text-sm text-gray-600">Самые длительные отношения в приложении</p>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {[...topCouples].sort((a, b) => b.daysTogeter - a.daysTogeter).slice(0, 20).map((topCouple, index) => {
                    const isCurrentCouple = topCouple.id === couple?.id;
                    const rankColors = [
                      "from-yellow-400 to-yellow-600", // 1st
                      "from-gray-300 to-gray-500",     // 2nd
                      "from-orange-400 to-orange-600"  // 3rd
                    ];
                    
                    return (
                      <motion.div
                        key={topCouple.id}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: index * 0.03 }}
                      >
                        <Card className={`border-none shadow-md hover:shadow-lg transition-shadow ${
                          isCurrentCouple ? "ring-2 ring-pink-500 bg-pink-50" : ""
                        }`}>
                          <CardContent className="p-4">
                            <div className="flex items-center gap-4">
                              {/* Rank */}
                              <div className={`flex-shrink-0 w-12 h-12 rounded-full flex items-center justify-center font-bold text-white ${
                                index < 3 
                                  ? `bg-gradient-to-br ${rankColors[index]} shadow-lg` 
                                  : "bg-gray-200 text-gray-600"
                              }`}>
                                {index < 3 ? (
                                  <Crown className="w-6 h-6" />
                                ) : (
                                  <span className="text-lg">#{index + 1}</span>
                                )}
                              </div>

                              {/* Couple Photo */}
                              {topCouple.couple_photo ? (
                                <img
                                  src={topCouple.couple_photo}
                                  alt={topCouple.couple_name}
                                  className="w-16 h-16 rounded-full object-cover border-2 border-white shadow"
                                />
                              ) : (
                                <div className="w-16 h-16 rounded-full bg-gradient-to-br from-pink-200 to-purple-200 flex items-center justify-center shadow">
                                  <Heart className="w-8 h-8 text-pink-500 fill-pink-500" />
                                </div>
                              )}

                              {/* Info */}
                              <div className="flex-1 min-w-0">
                                <h3 className="font-semibold text-lg truncate flex items-center gap-2">
                                  {topCouple.couple_name}
                                  {isCurrentCouple && (
                                    <Badge className="bg-pink-500">Вы</Badge>
                                  )}
                                </h3>
                                <p className="text-sm text-gray-600">
                                  {topCouple.daysTogeter} дней вместе
                                </p>
                              </div>

                              {/* Stats */}
                              <div className="flex flex-col items-end gap-1">
                                <div className="flex items-center gap-1">
                                  <Award className="w-4 h-4 text-yellow-600" />
                                  <span className="text-sm font-semibold">{topCouple.achievementCount}</span>
                                </div>
                                {index < 3 && (
                                  <Badge variant="secondary" className={`bg-gradient-to-r ${rankColors[index]} text-white border-none`}>
                                    TOP {index + 1}
                                  </Badge>
                                )}
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      </motion.div>
                    );
                  })}

                  {topCouples.length === 0 && (
                    <div className="text-center py-12">
                      <TrendingUp className="w-16 h-16 mx-auto mb-4 text-gray-400" />
                      <p className="text-gray-500">Рейтинг пока пуст</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* By Achievements */}
            <TabsContent value="achievements">
              <Card className="border-none shadow-xl">
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-gradient-to-r from-purple-400 to-pink-500 rounded-full flex items-center justify-center">
                      <Award className="w-7 h-7 text-white" />
                    </div>
                    <div>
                      <CardTitle className="text-2xl">Рейтинг по достижениям</CardTitle>
                      <p className="text-sm text-gray-600">Самые успешные пары</p>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {[...topCouples].sort((a, b) => b.achievementCount - a.achievementCount).slice(0, 20).map((topCouple, index) => {
                    const isCurrentCouple = topCouple.id === couple?.id;
                    
                    return (
                      <motion.div
                        key={topCouple.id}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: index * 0.03 }}
                      >
                        <Card className={`border-none shadow-md hover:shadow-lg transition-shadow ${
                          isCurrentCouple ? "ring-2 ring-pink-500 bg-pink-50" : ""
                        }`}>
                          <CardContent className="p-4">
                            <div className="flex items-center gap-4">
                              <div className="flex-shrink-0 w-12 h-12 rounded-full bg-purple-100 flex items-center justify-center font-bold text-purple-600">
                                #{index + 1}
                              </div>

                              {topCouple.couple_photo ? (
                                <img
                                  src={topCouple.couple_photo}
                                  alt={topCouple.couple_name}
                                  className="w-16 h-16 rounded-full object-cover border-2 border-white shadow"
                                />
                              ) : (
                                <div className="w-16 h-16 rounded-full bg-gradient-to-br from-pink-200 to-purple-200 flex items-center justify-center shadow">
                                  <Heart className="w-8 h-8 text-pink-500 fill-pink-500" />
                                </div>
                              )}

                              <div className="flex-1 min-w-0">
                                <h3 className="font-semibold text-lg truncate flex items-center gap-2">
                                  {topCouple.couple_name}
                                  {isCurrentCouple && <Badge className="bg-pink-500">Вы</Badge>}
                                </h3>
                                <p className="text-sm text-gray-600">
                                  {topCouple.achievementCount} достижений
                                </p>
                              </div>

                              <div className="text-3xl">
                                {index === 0 ? "🥇" : index === 1 ? "🥈" : index === 2 ? "🥉" : "🏆"}
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      </motion.div>
                    );
                  })}

                  {topCouples.length === 0 && (
                    <div className="text-center py-12">
                      <TrendingUp className="w-16 h-16 mx-auto mb-4 text-gray-400" />
                      <p className="text-gray-500">Рейтинг пока пуст</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          {/* Achievement Stats */}
          <div className="grid md:grid-cols-3 gap-4">
            <Card className="border-none shadow-lg">
              <CardContent className="p-6 text-center">
                <div className="w-12 h-12 mx-auto mb-3 bg-yellow-100 rounded-full flex items-center justify-center">
                  <Trophy className="w-6 h-6 text-yellow-600" />
                </div>
                <p className="text-3xl font-bold text-gray-900">
                  {topCouples.length > 0 ? Math.max(...topCouples.map(c => c.daysTogeter)) : 0}
                </p>
                <p className="text-sm text-gray-600">Рекорд по дням</p>
              </CardContent>
            </Card>

            <Card className="border-none shadow-lg">
              <CardContent className="p-6 text-center">
                <div className="w-12 h-12 mx-auto mb-3 bg-pink-100 rounded-full flex items-center justify-center">
                  <Heart className="w-6 h-6 text-pink-600 fill-pink-600" />
                </div>
                <p className="text-3xl font-bold text-gray-900">{topCouples.length}</p>
                <p className="text-sm text-gray-600">Активных пар</p>
              </CardContent>
            </Card>

            <Card className="border-none shadow-lg">
              <CardContent className="p-6 text-center">
                <div className="w-12 h-12 mx-auto mb-3 bg-purple-100 rounded-full flex items-center justify-center">
                  <Award className="w-6 h-6 text-purple-600" />
                </div>
                <p className="text-3xl font-bold text-gray-900">
                  {topCouples.reduce((sum, c) => sum + c.achievementCount, 0)}
                </p>
                <p className="text-sm text-gray-600">Всего достижений</p>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
