import Ionicons from '@expo/vector-icons/Ionicons'
import { Linking, Pressable, Text, View } from 'react-native'

import { CG } from '@/lib/config'
import type { Level } from '@/lib/verdict'

export const LEVEL_COLOR: Record<Level, string> = { pass: '#16A34A', warn: '#D97706', block: '#DC2626' }
export const LEVEL_LABEL: Record<Level, string> = { pass: 'PASS', warn: 'WARN', block: 'BLOCK' }
const LEVEL_ICON: Record<Level, 'checkmark-circle' | 'alert-circle' | 'close-circle'> = {
  pass: 'checkmark-circle',
  warn: 'alert-circle',
  block: 'close-circle',
}

export function LevelIcon({ level, size = 20 }: { level: Level; size?: number }) {
  return <Ionicons color={LEVEL_COLOR[level]} name={LEVEL_ICON[level]} size={size} />
}

export function LevelBadge({ level }: { level: Level }) {
  return (
    <View style={{ backgroundColor: LEVEL_COLOR[level] }} className="rounded-full px-3 py-1">
      <Text className="text-xs font-bold tracking-widest text-white">{LEVEL_LABEL[level]}</Text>
    </View>
  )
}

export function Attribution() {
  return (
    <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(CG.attributionUrl)}>
      <Text className="py-2 text-center text-xs text-neutral-500 dark:text-neutral-400">
        {CG.attribution} · coingecko.com/en/api
      </Text>
    </Pressable>
  )
}

export function Btn({
  label,
  onPress,
  icon,
  kind = 'primary',
  disabled,
}: {
  label: string
  onPress: () => void
  icon?: React.ComponentProps<typeof Ionicons>['name']
  kind?: 'primary' | 'outline'
  disabled?: boolean
}) {
  const primary = kind === 'primary'
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={{ opacity: disabled ? 0.5 : 1 }}
      className={
        primary
          ? 'flex-row items-center justify-center gap-2 rounded-xl bg-[#208AEF] px-4 py-3'
          : 'flex-row items-center justify-center gap-2 rounded-xl border border-[#208AEF] px-4 py-3'
      }
    >
      {icon ? <Ionicons color={primary ? '#fff' : '#208AEF'} name={icon} size={18} /> : null}
      <Text className={primary ? 'font-semibold text-white' : 'font-semibold text-[#208AEF]'}>{label}</Text>
    </Pressable>
  )
}

export const usdFmt = (n: number | null | undefined) => {
  if (n === null || n === undefined) return 'n/a'
  if (n >= 1) return `$${n.toLocaleString('en-US', { maximumFractionDigits: 2 })}`
  if (n >= 0.01) return `$${n.toFixed(4)}`
  return `$${n.toPrecision(3)}`
}
