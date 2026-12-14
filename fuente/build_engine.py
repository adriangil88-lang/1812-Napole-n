import glob
parts=sorted(glob.glob('game/src/p*.js'))
body='\n'.join(open(p).read() for p in parts)
out='''(function(root){
"use strict";
%s
var GameEngine={newState:newState,game:game,runGame:runGame,randomPolicy:randomPolicy,D:D,ADJ:ADJ,N:N,area:area,unitsIn:unitsIn,cnt:cnt,
 checkMove:checkMove,rngNext:rngNext,CARD:CARD,BCARD:BCARD,supplyDist:supplyDist,battleLosses:battleLosses,vpShiftFor:vpShiftFor,attritionCell:attritionCell,dieValue:dieValue,OTHER:OTHER,ORDER_NAME:ORDER_NAME,TYPENAME:TYPENAME,SIDENAME:SIDENAME,
 leadersIn:leadersIn,poolCount:poolCount,isCav:isCav,isInf:isInf,conn:conn,forceSpeed:forceSpeed,autoLossOrder:autoLossOrder,cardInfo:cardInfo,hasIcon:hasIcon,poolCount:poolCount,MONTHNAME:MONTHNAME,depotConnDist:depotConnDist,evadeCandidates:evadeCandidates,reachable:reachable,
 playableAt:playableAt,BATTLE_TABLE:BATTLE_TABLE,DIE:DIE,WEATHER:WEATHER,ATT_ROWS:ATT_ROWS,setCur:function(S){CUR=S;},checkMove:checkMove,validateSel:validateSelection,aiMakeAgent:aiMakeAgent,aiObserve:aiObserve,aiTrainVsModel:aiTrainVsModel,aiNewWeights:aiNewWeights,aiLearn:aiLearn,aiReward:aiReward,aiExport:aiExport,aiImport:aiImport,AI_LEVELS:AI_LEVELS,inSupply:inSupply,depotsOnMap:depotsOnMap,isOffmapFor:isOffmapFor,seniorLeader:seniorLeader,execMarchOrder:execMarchOrder,addUnit:addUnit,moveUnit:moveUnit,placeLeader:placeLeader};
if(typeof module!=="undefined"&&module.exports)module.exports=GameEngine;else root.GameEngine=GameEngine;
})(typeof window!=="undefined"?window:globalThis);
'''
data=open('game/data.js').read()
open('game/engine.js','w').write(data+'\n'+out%body)
print(len(out%body))
