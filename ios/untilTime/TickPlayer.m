#import <React/RCTBridgeModule.h>

// TickPlayer.swift'in React Native'e tanıtımı (util/tickPlayer.js).
@interface RCT_EXTERN_MODULE(TickPlayer, NSObject)

RCT_EXTERN_METHOD(start:(NSString *)sound
                  volume:(nonnull NSNumber *)volume
                  endsAt:(nonnull NSNumber *)endsAt)

RCT_EXTERN_METHOD(stop)

RCT_EXTERN_METHOD(preview:(NSString *)sound
                  volume:(nonnull NSNumber *)volume)

@end
