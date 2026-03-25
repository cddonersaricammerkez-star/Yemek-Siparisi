import React, { useEffect, useRef, useState } from "react";
import { Animated, Dimensions, StyleSheet, Text, View } from "react-native";

interface Props {
  text: string;
  speed?: number;
  backgroundColor?: string;
  textColor?: string;
  fontSize?: number;
}

const SCREEN_WIDTH = Dimensions.get("window").width;

export default function MarqueeText({
  text,
  speed = 55,
  backgroundColor = "rgba(0,0,0,0.18)",
  textColor = "#fff",
  fontSize = 12,
}: Props) {
  const translateX = useRef(new Animated.Value(SCREEN_WIDTH)).current;
  const [textWidth, setTextWidth] = useState(SCREEN_WIDTH * 2);
  const animRef = useRef<Animated.CompositeAnimation | null>(null);

  const startAnim = (tWidth: number) => {
    if (animRef.current) animRef.current.stop();
    const duration = ((SCREEN_WIDTH + tWidth) / speed) * 1000;
    translateX.setValue(SCREEN_WIDTH);
    animRef.current = Animated.loop(
      Animated.timing(translateX, {
        toValue: -tWidth,
        duration,
        useNativeDriver: true,
      })
    );
    animRef.current.start();
  };

  useEffect(() => {
    startAnim(textWidth);
    return () => animRef.current?.stop();
  }, [text, textWidth]);

  if (!text) return null;

  return (
    <View style={[styles.container, { backgroundColor }]}>
      <Animated.View style={{ transform: [{ translateX }] }}>
        <Text
          style={[styles.text, { color: textColor, fontSize }]}
          numberOfLines={1}
          onLayout={e => {
            const w = e.nativeEvent.layout.width;
            if (w > 0 && w !== textWidth) {
              setTextWidth(w);
              startAnim(w);
            }
          }}
        >
          {text}{"   ·   "}{text}
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    overflow: "hidden",
    paddingVertical: 7,
  },
  text: {
    fontFamily: "Inter_500Medium",
    whiteSpace: "nowrap",
  } as any,
});
