import { CameraView, useCameraPermissions } from 'expo-camera'
import { useRef } from 'react'
import { Text, View } from 'react-native'

import { Btn } from './ui'

/** Full-width camera that reports the first QR code it sees. Only mounted while the user is scanning. */
export function ScanFeatureCamera({ onCode, onClose }: { onCode: (data: string) => void; onClose: () => void }) {
  const [permission, requestPermission] = useCameraPermissions()
  const done = useRef(false)

  if (!permission) return <View className="h-72 rounded-2xl bg-black" />
  if (!permission.granted) {
    return (
      <View className="gap-3 rounded-2xl border border-neutral-300 p-4 dark:border-neutral-700">
        <Text className="text-base text-neutral-900 dark:text-neutral-100">
          SeekScan uses the camera only to read a token QR code. Nothing is recorded or uploaded.
        </Text>
        <Btn label="Allow camera" icon="camera" onPress={() => void requestPermission()} />
        <Btn label="Cancel" kind="outline" onPress={onClose} />
      </View>
    )
  }
  return (
    <View className="gap-3">
      <View className="h-72 overflow-hidden rounded-2xl bg-black">
        <CameraView
          style={{ flex: 1 }}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={(r) => {
            if (done.current) return
            done.current = true
            onCode(r.data)
          }}
        />
      </View>
      <Btn label="Close camera" kind="outline" icon="close" onPress={onClose} />
    </View>
  )
}
