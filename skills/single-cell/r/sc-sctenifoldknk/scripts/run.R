args <- commandArgs(TRUE)
out <- normalizePath(args[1]); mode <- args[2]
c <- jsonlite::fromJSON(args[3])
.libPaths(c$r_library)
stopifnot(all(normalizePath(.libPaths()) == normalizePath(c$r_library)))
library(scTenifoldKnk)
for (pkg in loadedNamespaces()) stopifnot(dirname(find.package(pkg)) == normalizePath(c$r_library))
library(Matrix)
lock <- jsonlite::fromJSON(file.path(out,'environment/reference_source_lock.json'))
stopifnot(as.character(packageVersion('scTenifoldKnk'))==lock$scTenifoldKnk_version,
          as.character(packageVersion('scTenifoldNet'))==lock$scTenifoldNet_version)
RhpcBLASctl::blas_set_num_threads(1L); RhpcBLASctl::omp_set_num_threads(1L)
options(mc.cores=c$cpus)
write.csv(installed.packages()[,c('Package','Version','Built','LibPath')],file.path(out,'environment','r_packages.csv'),row.names=FALSE)
capture.output(sessionInfo(),file=file.path(out,'environment',paste0('session_',mode,'.txt')))
if(mode=='preflight') {
 cat('PREFLIGHT PASS\n'); quit(status=0)
}
if(mode=='official') {
 nCells <- 2000; nGenes <- 100; set.seed(1)
 X <- matrix(round(rnbinom(nGenes*nCells,size=20,prob=.98)),ncol=nCells)
 rownames(X) <- c(paste0('ng',1:90),paste0('mt-',1:10));target <- 'ng10'
 dir.create(file.path(out,'input'))
 writeMM(Matrix(X,sparse=TRUE),file.path(out,'input/counts.mtx'))
 write.csv(data.frame(gene_symbol=rownames(X),feature_id=rownames(X)),file.path(out,'input/genes.csv'),row.names=FALSE)
 write.csv(data.frame(obs_name=paste0('cell',seq_len(ncol(X)))),file.path(out,'input/cells.csv'),row.names=FALSE)
 writeLines(target,file.path(out,'input/target.txt'))
} else {
 X <- as(readMM(file.path(out,'input/counts.mtx')),'CsparseMatrix')
 rownames(X) <- read.csv(file.path(out,'input/genes.csv'),check.names=FALSE,colClasses='character')$gene_symbol
 colnames(X) <- read.csv(file.path(out,'input/cells.csv'),check.names=FALSE,colClasses='character')$obs_name
 target <- trimws(readLines(file.path(out,'input/target.txt')))
}
stopifnot(!anyDuplicated(rownames(X)), all(is.finite(X)), all(X>=0), all(X==floor(X)), target %in% rownames(X))
p <- list(gKO=target,transcriptomeWide=FALSE,qc=(mode=='official'),qc_minLibSize=if(mode=='official') 30 else 1000,qc_removeOutlierCells=TRUE,qc_minPCT=.05,qc_maxMTratio=.1,nc_lambda=0,nc_nNet=c$networks,nc_nCells=c$network_cells,nc_nComp=3L,nc_scaleScores=TRUE,nc_symmetric=FALSE,nc_q=.9,nc_priorNetwork=NULL,td_K=3L,td_maxIter=1000L,td_maxError=1e-5,td_nDecimal=3L,ma_nDim=2L,ma_method='manifold',ma_heatT=10,dr_empiricalNull=FALSE,dr_direction=FALSE,dr_directionT=5,dr_directionRegressLibSize=FALSE,nCores=c$cpus,seed=c$seed)
dput(p,file=file.path(out,paste0('parameters_',mode,'.R')))
.capture <- new.env(parent=emptyenv())
trace('manifoldAlignment',where=asNamespace('scTenifoldKnk'),tracer=quote({
 assign('WT',X,envir=get('.capture',envir=.GlobalEnv));assign('KO',Y,envir=get('.capture',envir=.GlobalEnv))
 target0 <- get('target',envir=.GlobalEnv)
 out0 <- get('out',envir=.GlobalEnv)
 mode0 <- get('mode',envir=.GlobalEnv)
 saveRDS(list(WT=X,KO=Y),file.path(out0,paste0(mode0,'_manifold_inputs.rds')))
 jsonlite::write_json(list(interpretation_status=if(sum(X[target0,]!=0)>0) 'PERTURBATION_COMPUTED' else 'WARN_NO_EFFECT'),file.path(out0,'interpretation.json'),auto_unbox=TRUE)
 stopifnot(identical(dim(X),dim(Y)),identical(dimnames(X),dimnames(Y)),all(Y[target0,]==0),all(X[setdiff(rownames(X),target0),]==Y[setdiff(rownames(Y),target0),]))
}),print=FALSE)
t0 <- proc.time()[3]
result <- do.call(scTenifoldKnk,c(list(countMatrix=X),p))
elapsed <- proc.time()[3]-t0
untrace('manifoldAlignment',where=asNamespace('scTenifoldKnk'))
stopifnot(exists('KO',envir=.capture,inherits=FALSE))
WT <- as.matrix(result$tensorNetworks$WT); KO <- as.matrix(.capture$KO)
stopifnot(identical(dim(WT),dim(KO)),identical(dimnames(WT),dimnames(KO)),all(is.finite(WT)),all(is.finite(KO)),all(KO[target,]==0))
stopifnot(isTRUE(all.equal(WT,as.matrix(.capture$WT),tolerance=0)),all(KO[setdiff(rownames(KO),target),]==WT[setdiff(rownames(WT),target),]))
DR <- result$diffRegulation
stopifnot(nrow(DR)>0, all(vapply(DR[vapply(DR,is.numeric,logical(1))],function(z) all(is.finite(z)),logical(1))))
print(names(DR))
pcols <- grep('p.adj|p.value|pval|FDR|p_adj',names(DR),value=TRUE,ignore.case=TRUE)
stopifnot(length(pcols)>0,all(vapply(DR[pcols],function(z)all(z>=0 & z<=1),logical(1))))
stopifnot(all(is.finite(as.matrix(result$manifoldAlignment))))
if(mode!='official') stopifnot(nrow(WT)==nrow(X),setequal(rownames(WT),rownames(X)))
saveRDS(list(result=result,KO=Matrix(KO),parameters=p),file.path(out,paste0(mode,'_networks_result.rds')))
write.csv(DR,file.path(out,paste0(mode,'_knockout_results.csv')),row.names=FALSE)
write.csv(data.frame(status='PASS',interpretation=if(sum(WT[target,]!=0)>0) 'PERTURBATION_COMPUTED' else 'WARN_NO_EFFECT',mode=mode,elapsed_seconds=elapsed,network_genes=nrow(WT),WT_target_outgoing_edges=sum(WT[target,]!=0),KO_target_outgoing_edges=sum(KO[target,]!=0),manifold_captured=TRUE),file.path(out,paste0(mode,'_validation.csv')),row.names=FALSE)
if(mode=='repeat') {
 previous <- readRDS(file.path(out,'real_networks_result.rds'))
 a <- previous$result$diffRegulation;b <- DR
 a <- a[order(a$gene),];b <- b[order(b$gene),];rownames(a)<-NULL;rownames(b)<-NULL
 eq <- isTRUE(all.equal(a,b,tolerance=1e-8))
 weq <- isTRUE(all.equal(previous$result$tensorNetworks$WT,result$tensorNetworks$WT,tolerance=1e-8))
 keq <- isTRUE(all.equal(previous$KO,Matrix(KO),tolerance=1e-8))
 write.csv(data.frame(results_equal=eq,WT_equal=weq,KO_equal=keq,tolerance=1e-8),file.path(out,'reproducibility.csv'),row.names=FALSE)
 stopifnot(eq,weq,keq)
}
cat('PASS',mode,'seconds',elapsed,'\n')
