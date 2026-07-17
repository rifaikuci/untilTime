// AddRoutine.js
import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  Alert, SafeAreaView, View, KeyboardAvoidingView, Platform,
  ScrollView, Text, TouchableOpacity,
} from "react-native";
import { Header, InputCheckbox, InputText, Loading, UcButton } from "../../components";
import createWebClient from "../../webClient";
import { useFocusEffect } from "@react-navigation/native";
import { useTheme } from "../../constants/ThemeContext";
import { useAuth } from "../../constants/AuthContext";
import { SIZES, SHADOWS } from "../../constants/theme";
import Icon from "react-native-vector-icons/Feather";
import { addRoutineOfflineFirst } from "../../util/syncService";

// ─── Sabitler ───
const COLORS_PALETTE = [
  "#FF6B6B", "#6366F1", "#3B82F6", "#10B981", "#F59E0B",
  "#EC4899", "#8B5CF6", "#14B8A6", "#F97316", "#EF4444",
  "#06B6D4", "#84CC16",
];

const EMOJI_LIST = [
  "⏱️", "💻", "📚", "🏋️", "🧘", "🇬🇧", "📋", "🎨", "🎵", "✍️",
  "🏃", "🧠", "🍳", "💤", "🌅", "🎯", "🔬", "📐", "🎸", "🏊",
  "🚴", "📷", "🌿", "💼",
];

const DAYS = [
  { key: 0, short: "Pz", long: "Pazar" },
  { key: 1, short: "Pt", long: "Pazartesi" },
  { key: 2, short: "Sa", long: "Salı" },
  { key: 3, short: "Ça", long: "Çarşamba" },
  { key: 4, short: "Pe", long: "Perşembe" },
  { key: 5, short: "Cu", long: "Cuma" },
  { key: 6, short: "Ct", long: "Cumartesi" },
];

const PRIORITIES = [
  { key: "low", label: "Düşük", icon: "arrow-down", color: "#10B981" },
  { key: "medium", label: "Orta", icon: "minus", color: "#F59E0B" },
  { key: "high", label: "Yüksek", icon: "arrow-up", color: "#EF4444" },
];

const GOAL_PRESETS = [15, 30, 45, 60, 90, 120];

const formatGoalTime = (minutes) => {
  if (!minutes || minutes === 0) return "Hedef yok";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h > 0 && m > 0) return `${h} sa ${m} dk`;
  if (h > 0) return `${h} saat`;
  return `${m} dakika`;
};

const formatTotalTime = (seconds) => {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h} sa ${m} dk`;
  return `${m} dk`;
};

// ─── Section Header Bileşeni ───
const SectionHeader = ({ icon, title, colors, accentColor }) => (
  <View style={{
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
    marginTop: 4,
  }}>
    <Icon name={icon} size={16} color={accentColor || colors.primary} />
    <Text style={{
      fontSize: SIZES.fontSm,
      fontWeight: '700',
      color: accentColor || colors.primary,
      marginLeft: 8,
      letterSpacing: 0.5,
      textTransform: 'uppercase',
    }}>
      {title}
    </Text>
  </View>
);

// ─── Ana Bileşen ───
const AddRoutine = (props) => {
  const { colors } = useTheme();
  const { user } = useAuth();
  const params = props.route?.params || {};
  const routineId = params.mode === "create" ? null : params.routineId;
  const deviceId = params.deviceId;

  const mainPage = useRef(params.mainPage !== 0);
  const scrollRef = useRef(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [title, setTitle] = useState("");
  const [selectedColor, setSelectedColor] = useState(colors.primary || COLORS_PALETTE[0]);
  const [selectedEmoji, setSelectedEmoji] = useState("⏱️");
  const [priority, setPriority] = useState("medium");
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(0);
  const [reminderDays, setReminderDays] = useState([]);
  const [note, setNote] = useState("");
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [routineStats, setRoutineStats] = useState(null);

  const colorOptions = useMemo(
    () => Array.from(new Set([colors.primary, ...COLORS_PALETTE].filter(Boolean))),
    [colors.primary],
  );

  const resetForm = useCallback(() => {
    setTitle("");
    setSelectedColor(colors.primary || COLORS_PALETTE[0]);
    setSelectedEmoji("⏱️");
    setPriority("medium");
    setDailyGoalMinutes(0);
    setReminderDays([]);
    setNote("");
    setShowEmojiPicker(false);
    setRoutineStats(null);
    mainPage.current = true;
  }, [colors.primary]);

  useFocusEffect(
    useCallback(() => {
      scrollRef.current?.scrollTo({ y: 0, animated: false });

      if (routineId) {
        fetchData();
      } else {
        resetForm();
      }
    }, [routineId, resetForm]),
  );

  const fetchData = async () => {
    if (routineId) {
      try {
        setIsLoading(true);
        const WebClient = await createWebClient();
        const response = await WebClient.post("", {
          method: "getRoutineId",
          routineId: routineId,
        });
        setTitle(response.data.title);
        if (response.data.color) setSelectedColor(response.data.color);
        if (response.data.emoji) setSelectedEmoji(response.data.emoji);
        if (response.data.priority) setPriority(response.data.priority);
        if (response.data.dailyGoalMinutes) setDailyGoalMinutes(response.data.dailyGoalMinutes);
        if (response.data.reminderDays) setReminderDays(response.data.reminderDays);
        if (response.data.note) setNote(response.data.note);
      } catch (error) {
        console.error("Error using WebClient:", error);
      } finally {
        setIsLoading(false);
      }
    }
  };

  const handleTitleChange = useCallback((text) => setTitle(text), []);
  const handleNoteChange = useCallback((text) => setNote(text), []);
  const handleCheckboxChange = useCallback((isChecked) => { mainPage.current = isChecked; }, []);

  const toggleReminderDay = useCallback((dayKey) => {
    setReminderDays(prev =>
      prev.includes(dayKey) ? prev.filter(d => d !== dayKey) : [...prev, dayKey].sort()
    );
  }, []);

  const currentUserId =
    user?.id ??
    user?.userId ??
    user?.user_id ??
    user?.ID ??
    null;

  const getExtras = () => ({
    color: selectedColor,
    emoji: selectedEmoji,
    priority,
    dailyGoalMinutes,
    reminderDays,
    note: note.trim(),
    ...(currentUserId != null ? { userId: currentUserId } : {}),
  });

  const handleSubmit = async () => {
    if (title.trim()) {
      try {
        setIsSaving(true);
        const result = await addRoutineOfflineFirst({
          title: title.trim(),
          isMainPage: mainPage.current ? 1 : 0,
          ...getExtras(),
        });

        if (result.isOffline || result.reason === "offline") {
          showAlert({ data: { success: true } }, "İnternet yok, rutin bağlantı gelince senkronize edilecek");
          return;
        }

        if (result.success) {
          showAlert({ data: { success: true } }, "Rutin başarılı bir şekilde kaydedildi");
          return;
        }

        showAlert(null, "Rutin kaydedilirken bir hata oluştu");
      } catch (error) {
        console.error("Error:", error);
        showAlert(null, "İnterneti kontrol ediniz");
      } finally {
        setIsSaving(false);
      }
    } else {
      showAlert(null, "Rutin adı giriniz");
    }
  };

  const handleUpdate = async () => {
    if (title.trim()) {
      try {
        setIsSaving(true);
        const WebClient = await createWebClient();
        const response = await WebClient.post("", {
          method: "updateRoutine",
          title: title.trim(),
          isMainPage: mainPage.current ? 1 : 0,
          routineId: routineId,
          ...getExtras(),
        });
        showAlert(response, "Rutin başarılı bir şekilde güncellendi");
      } catch (error) {
        console.error("Error:", error);
      } finally {
        setIsSaving(false);
      }
    } else {
      showAlert(null, "Rutin adı giriniz");
    }
  };

  const handleDelete = async () => {
    Alert.alert("Silme Onayı", "Bu rutini silmek istediğinizden emin misiniz?", [
      { text: "İptal", style: "cancel" },
      {
        text: "Sil",
        style: "destructive",
        onPress: async () => {
          try {
            setIsSaving(true);
            const WebClient = await createWebClient();
            const responseDelete = await WebClient.post("", {
              method: "deleteRoutine",
              routineId,
              deviceId,
            });
            showAlert(responseDelete, "Rutin başarılı bir şekilde silindi");
          } catch (error) {
            console.error("Error:", error);
          } finally {
            setIsSaving(false);
          }
        },
      },
    ]);
  };

  const showAlert = (response, successMessage) => {
    const success = response?.data?.success;
    Alert.alert(
      success ? "✅ Başarılı" : "⚠️ Hata",
      success ? successMessage : "İşlem sırasında bir hata oluştu",
      [{ text: "Tamam", onPress: () => { if (success) props.navigation.goBack(); } }],
    );
  };

  if (isLoading) return <Loading />;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ paddingHorizontal: SIZES.baseContainerHorizontalMargin }}>
        <Header goBack={true} title={routineId ? "Rutin Güncelle" : "Yeni Rutin"} navigation={props.navigation} />
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView
          ref={scrollRef}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 60 }}
        >

          {/* ─── Preview Card ─── */}
          <View style={{
            marginHorizontal: SIZES.baseContainerHorizontalMargin,
            backgroundColor: colors.card,
            borderRadius: SIZES.radiusLg,
            padding: 20,
            marginTop: 12,
            borderLeftWidth: 5,
            borderLeftColor: selectedColor,
            ...SHADOWS.medium,
            shadowColor: colors.shadow,
          }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={{ fontSize: 36, marginRight: 14 }}>{selectedEmoji}</Text>
              <View style={{ flex: 1 }}>
                <Text style={{
                  fontSize: SIZES.fontLg,
                  fontWeight: '700',
                  color: title.trim() ? colors.text : colors.textTertiary,
                }} numberOfLines={1}>
                  {title.trim() || "Rutin adı..."}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4, gap: 8 }}>
                  <View style={{
                    backgroundColor: PRIORITIES.find(p => p.key === priority)?.color + '20',
                    paddingHorizontal: 8,
                    paddingVertical: 2,
                    borderRadius: 6,
                  }}>
                    <Text style={{
                      fontSize: SIZES.fontXs,
                      fontWeight: '600',
                      color: PRIORITIES.find(p => p.key === priority)?.color,
                    }}>
                      {PRIORITIES.find(p => p.key === priority)?.label}
                    </Text>
                  </View>
                  {dailyGoalMinutes > 0 && (
                    <Text style={{ fontSize: SIZES.fontXs, color: colors.textSecondary }}>
                      🎯 {formatGoalTime(dailyGoalMinutes)}
                    </Text>
                  )}
                </View>
              </View>
            </View>
          </View>

          {/* ─── İstatistik Özeti (Güncelleme modunda) ─── */}
          {routineId && routineStats && (
            <View style={{
              flexDirection: 'row',
              marginHorizontal: SIZES.baseContainerHorizontalMargin,
              marginTop: 12,
              gap: 10,
            }}>
              <View style={{
                flex: 1,
                backgroundColor: colors.card,
                borderRadius: SIZES.radiusMd,
                padding: 14,
                alignItems: 'center',
                ...SHADOWS.small,
              }}>
                <Icon name="clock" size={18} color={colors.primary} />
                <Text style={{ fontSize: SIZES.fontLg, fontWeight: '700', color: colors.text, marginTop: 6 }}>
                  {formatTotalTime(routineStats.totalAllTimeSeconds)}
                </Text>
                <Text style={{ fontSize: SIZES.fontXs, color: colors.textSecondary, marginTop: 2 }}>
                  Toplam Süre
                </Text>
              </View>
              <View style={{
                flex: 1,
                backgroundColor: colors.card,
                borderRadius: SIZES.radiusMd,
                padding: 14,
                alignItems: 'center',
                ...SHADOWS.small,
              }}>
                <Icon name="zap" size={18} color="#F59E0B" />
                <Text style={{ fontSize: SIZES.fontLg, fontWeight: '700', color: colors.text, marginTop: 6 }}>
                  {routineStats.streakDays} gün
                </Text>
                <Text style={{ fontSize: SIZES.fontXs, color: colors.textSecondary, marginTop: 2 }}>
                  Seri
                </Text>
              </View>
              <View style={{
                flex: 1,
                backgroundColor: colors.card,
                borderRadius: SIZES.radiusMd,
                padding: 14,
                alignItems: 'center',
                ...SHADOWS.small,
              }}>
                <Icon name="calendar" size={18} color="#10B981" />
                <Text style={{ fontSize: SIZES.fontLg, fontWeight: '700', color: colors.text, marginTop: 6 }}>
                  {routineStats.created_at?.substring(5) || '-'}
                </Text>
                <Text style={{ fontSize: SIZES.fontXs, color: colors.textSecondary, marginTop: 2 }}>
                  Başlangıç
                </Text>
              </View>
            </View>
          )}

          {/* ─── Form Alanları ─── */}
          <View style={{
            backgroundColor: colors.card,
            marginHorizontal: SIZES.baseContainerHorizontalMargin,
            borderRadius: SIZES.radiusLg,
            padding: 20,
            marginTop: 16,
            ...SHADOWS.small,
            shadowColor: colors.shadow,
          }}>

            {/* Rutin Adı */}
            <SectionHeader icon="edit-3" title="Temel Bilgiler" colors={colors} accentColor={selectedColor} />
            <InputText
              placeHolderText={"Rutin adını giriniz..."}
              value={title}
              onChangeText={handleTitleChange}
              label="Rutin Adı"
              trimOnBlur={true}
              accentColor={selectedColor}
            />

            <View style={{ marginHorizontal: 16, marginTop: 12 }}>
              <InputCheckbox
                value={mainPage.current}
                label="Ana sayfada göster"
                onChange={handleCheckboxChange}
                accentColor={selectedColor}
              />
            </View>
          </View>

          {/* ─── Emoji Seçici ─── */}
          <View style={{
            backgroundColor: colors.card,
            marginHorizontal: SIZES.baseContainerHorizontalMargin,
            borderRadius: SIZES.radiusLg,
            padding: 20,
            marginTop: 12,
            ...SHADOWS.small,
            shadowColor: colors.shadow,
          }}>
            <SectionHeader icon="smile" title="Emoji Seç" colors={colors} accentColor={selectedColor} />

            <TouchableOpacity
              onPress={() => setShowEmojiPicker(!showEmojiPicker)}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: colors.inputBackground,
                borderRadius: SIZES.radiusMd,
                padding: 14,
                borderWidth: 1,
                borderColor: colors.inputBorder,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text style={{ fontSize: 28, marginRight: 12 }}>{selectedEmoji}</Text>
                <Text style={{ fontSize: SIZES.fontMd, color: colors.text, fontWeight: '500' }}>
                  Emoji değiştir
                </Text>
              </View>
              <Icon name={showEmojiPicker ? "chevron-up" : "chevron-down"} size={20} color={colors.icon} />
            </TouchableOpacity>

            {showEmojiPicker && (
              <View style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                marginTop: 12,
                gap: 6,
                justifyContent: 'center',
              }}>
                {EMOJI_LIST.map((emoji) => (
                  <TouchableOpacity
                    key={emoji}
                    onPress={() => { setSelectedEmoji(emoji); setShowEmojiPicker(false); }}
                    style={{
                      width: 48,
                      height: 48,
                      borderRadius: 14,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: selectedEmoji === emoji ? selectedColor + '20' : colors.chipBg,
                      borderWidth: selectedEmoji === emoji ? 2 : 0,
                      borderColor: selectedColor,
                    }}
                  >
                    <Text style={{ fontSize: 24 }}>{emoji}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>

          {/* ─── Renk Seçici ─── */}
          <View style={{
            backgroundColor: colors.card,
            marginHorizontal: SIZES.baseContainerHorizontalMargin,
            borderRadius: SIZES.radiusLg,
            padding: 20,
            marginTop: 12,
            ...SHADOWS.small,
            shadowColor: colors.shadow,
          }}>
            <SectionHeader icon="droplet" title="Renk Seç" colors={colors} accentColor={selectedColor} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
              {colorOptions.map((color) => (
                <TouchableOpacity
                  key={color}
                  onPress={() => setSelectedColor(color)}
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 21,
                    backgroundColor: color,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderWidth: selectedColor === color ? 3 : 0,
                    borderColor: colors.text,
                    transform: [{ scale: selectedColor === color ? 1.15 : 1 }],
                  }}
                >
                  {selectedColor === color && (
                    <Icon name="check" size={20} color="#FFFFFF" />
                  )}
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* ─── Öncelik Seviyesi ─── */}
          <View style={{
            backgroundColor: colors.card,
            marginHorizontal: SIZES.baseContainerHorizontalMargin,
            borderRadius: SIZES.radiusLg,
            padding: 20,
            marginTop: 12,
            ...SHADOWS.small,
            shadowColor: colors.shadow,
          }}>
            <SectionHeader icon="flag" title="Öncelik Seviyesi" colors={colors} accentColor={selectedColor} />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {PRIORITIES.map((p) => (
                <TouchableOpacity
                  key={p.key}
                  onPress={() => setPriority(p.key)}
                  style={{
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    paddingVertical: 14,
                    borderRadius: SIZES.radiusMd,
                    backgroundColor: priority === p.key ? p.color + '18' : colors.chipBg,
                    borderWidth: priority === p.key ? 1.5 : 0,
                    borderColor: p.color,
                    gap: 6,
                  }}
                >
                  <Icon name={p.icon} size={16} color={priority === p.key ? p.color : colors.textTertiary} />
                  <Text style={{
                    fontSize: SIZES.fontSm,
                    fontWeight: priority === p.key ? '700' : '500',
                    color: priority === p.key ? p.color : colors.textSecondary,
                  }}>
                    {p.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* ─── Günlük Hedef ─── */}
          <View style={{
            backgroundColor: colors.card,
            marginHorizontal: SIZES.baseContainerHorizontalMargin,
            borderRadius: SIZES.radiusLg,
            padding: 20,
            marginTop: 12,
            ...SHADOWS.small,
            shadowColor: colors.shadow,
          }}>
            <SectionHeader icon="target" title="Günlük Hedef" colors={colors} accentColor={selectedColor} />

            <View style={{
              backgroundColor: colors.inputBackground,
              borderRadius: SIZES.radiusMd,
              padding: 16,
              alignItems: 'center',
              marginBottom: 14,
              borderWidth: 1,
              borderColor: colors.inputBorder,
            }}>
              <Text style={{ fontSize: 28, fontWeight: '300', color: selectedColor, fontVariant: ['tabular-nums'] }}>
                {formatGoalTime(dailyGoalMinutes)}
              </Text>
            </View>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
              <TouchableOpacity
                onPress={() => setDailyGoalMinutes(0)}
                style={{
                  paddingHorizontal: 16,
                  paddingVertical: 10,
                  borderRadius: SIZES.radiusFull,
                  backgroundColor: dailyGoalMinutes === 0 ? selectedColor : colors.chipBg,
                }}
              >
                <Text style={{
                  fontSize: SIZES.fontSm,
                  fontWeight: '600',
                  color: dailyGoalMinutes === 0 ? '#FFFFFF' : colors.textSecondary,
                }}>
                  Yok
                </Text>
              </TouchableOpacity>
              {GOAL_PRESETS.map((mins) => (
                <TouchableOpacity
                  key={mins}
                  onPress={() => setDailyGoalMinutes(mins)}
                  style={{
                    paddingHorizontal: 16,
                    paddingVertical: 10,
                    borderRadius: SIZES.radiusFull,
                    backgroundColor: dailyGoalMinutes === mins ? selectedColor : colors.chipBg,
                  }}
                >
                  <Text style={{
                    fontSize: SIZES.fontSm,
                    fontWeight: '600',
                    color: dailyGoalMinutes === mins ? '#FFFFFF' : colors.textSecondary,
                  }}>
                    {formatGoalTime(mins)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* ─── Hatırlatma Günleri ─── */}
          <View style={{
            backgroundColor: colors.card,
            marginHorizontal: SIZES.baseContainerHorizontalMargin,
            borderRadius: SIZES.radiusLg,
            padding: 20,
            marginTop: 12,
            ...SHADOWS.small,
            shadowColor: colors.shadow,
          }}>
            <SectionHeader icon="bell" title="Hatırlatma Günleri" colors={colors} accentColor={selectedColor} />

            {/* Hızlı seçim butonları */}
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
              <TouchableOpacity
                onPress={() => setReminderDays([1, 2, 3, 4, 5])}
                style={{
                  flex: 1,
                  paddingVertical: 8,
                  borderRadius: SIZES.radiusSm,
                  backgroundColor: colors.chipBg,
                  alignItems: 'center',
                }}
              >
                <Text style={{ fontSize: SIZES.fontXs, fontWeight: '600', color: colors.textSecondary }}>
                  Hafta içi
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setReminderDays([0, 6])}
                style={{
                  flex: 1,
                  paddingVertical: 8,
                  borderRadius: SIZES.radiusSm,
                  backgroundColor: colors.chipBg,
                  alignItems: 'center',
                }}
              >
                <Text style={{ fontSize: SIZES.fontXs, fontWeight: '600', color: colors.textSecondary }}>
                  Hafta sonu
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setReminderDays([0, 1, 2, 3, 4, 5, 6])}
                style={{
                  flex: 1,
                  paddingVertical: 8,
                  borderRadius: SIZES.radiusSm,
                  backgroundColor: colors.chipBg,
                  alignItems: 'center',
                }}
              >
                <Text style={{ fontSize: SIZES.fontXs, fontWeight: '600', color: colors.textSecondary }}>
                  Her gün
                </Text>
              </TouchableOpacity>
            </View>

            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              {DAYS.map((day) => {
                const isSelected = reminderDays.includes(day.key);
                return (
                  <TouchableOpacity
                    key={day.key}
                    onPress={() => toggleReminderDay(day.key)}
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 22,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: isSelected ? selectedColor : colors.chipBg,
                      borderWidth: isSelected ? 0 : 1,
                      borderColor: colors.border,
                    }}
                  >
                    <Text style={{
                      fontSize: SIZES.fontSm,
                      fontWeight: isSelected ? '700' : '500',
                      color: isSelected ? '#FFFFFF' : colors.textSecondary,
                    }}>
                      {day.short}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {reminderDays.length > 0 && (
              <Text style={{
                fontSize: SIZES.fontXs,
                color: colors.textTertiary,
                marginTop: 10,
                textAlign: 'center',
              }}>
                {reminderDays.length === 7
                  ? "Her gün hatırlatılacak"
                  : `${reminderDays.map(d => DAYS.find(day => day.key === d)?.long).join(', ')}`
                }
              </Text>
            )}
          </View>

          {/* ─── Not Alanı ─── */}
          <View style={{
            backgroundColor: colors.card,
            marginHorizontal: SIZES.baseContainerHorizontalMargin,
            borderRadius: SIZES.radiusLg,
            padding: 20,
            marginTop: 12,
            ...SHADOWS.small,
            shadowColor: colors.shadow,
          }}>
            <SectionHeader icon="file-text" title="Not / Açıklama" colors={colors} accentColor={selectedColor} />
            <InputText
              placeHolderText={"İsteğe bağlı not ekleyin..."}
              value={note}
              onChangeText={handleNoteChange}
              multiline={true}
              trimOnBlur={true}
              accentColor={selectedColor}
            />
          </View>

          {/* ─── Butonlar ─── */}
          <View style={{ marginTop: 24, paddingBottom: 20 }}>
            {routineId ? (
              <>
                <UcButton
                  title={"Güncelle"}
                  handlePress={handleUpdate}
                  loading={isSaving}
                  accentColor={selectedColor}
                  icon={<Icon name="save" size={18} color={colors.textInverse} />}
                />
                <UcButton
                  title={"Rutini Sil"}
                  handlePress={handleDelete}
                  variant="danger"
                  disabled={isSaving}
                  icon={<Icon name="trash-2" size={18} color={colors.textInverse} />}
                />
              </>
            ) : (
              <UcButton
                title={"Kaydet"}
                handlePress={handleSubmit}
                loading={isSaving}
                accentColor={selectedColor}
                icon={<Icon name="plus-circle" size={18} color={colors.textInverse} />}
              />
            )}
          </View>

        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export default AddRoutine;
